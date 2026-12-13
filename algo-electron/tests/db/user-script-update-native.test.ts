import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import Database from 'better-sqlite3'
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  updateScript,
  toggleScript,
  runUserScriptTransaction,
} from '../../electron/db/repositories/userScript/mutations'
import {
  updateUserScriptRow,
  type UserScriptUpdateColumn,
} from '../../electron/db/repositories/userScript/update'
import { emitDataChanged, subscribeDataChanges } from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import { createOldUserScriptService, oldUpdateUserScriptRow } from './user-script-update-oracle'
import { insert, RAW_KEYS, snapshot } from './user-script-list-fixture'

const ROOT = path.resolve('tmp', 'user-script-update-native')
const NOW = 1768443630123
const FIELDS = [
  'name',
  'description',
  'version',
  'match_urls_json',
  'include_rules_json',
  'exclude_rules_json',
  'exclude_match_rules_json',
  'grant_json',
  'connect_json',
  'noframes',
  'run_at',
  'update_url',
  'download_url',
  'last_install_url',
  'antifeature_json',
  'icon_url',
  'code',
  'file_path',
  'site_ids_json',
  'enabled',
  'auto_update_enabled',
] as const
const FLAGS = new Set<string>(['noframes', 'enabled', 'auto_update_enabled'])
const CHILDREN = [
  'user_script_values',
  'user_script_resources',
  'user_script_host_permissions',
  'user_script_update_state',
] as const
const FULL = {
  name: 'New display',
  description: 'Description',
  version: '2.0',
  match_urls_json: 'not parsed',
  include_rules_json: '["include"]',
  exclude_rules_json: '["exclude"]',
  exclude_match_rules_json: '["exclude-match"]',
  grant_json: '["GM_getValue"]',
  connect_json: '["example.test"]',
  noframes: true,
  run_at: 'document-start',
  update_url: 'https://example.test/update',
  download_url: 'https://example.test/download',
  last_install_url: 'https://example.test/install',
  antifeature_json: '["ads"]',
  icon_url: 'https://example.test/icon',
  code: '/* updated */',
  file_path: '/synthetic/new.js',
  site_ids_json: 'unparsed sites',
  enabled: false,
  auto_update_enabled: false,
}
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Context = {
  db: Database.Database
  file: string
  update: typeof updateScript
  toggle: typeof toggleScript
  raw: typeof updateUserScriptRow
  observer: ReturnType<typeof observe>
  trace: string[]
  events: unknown[]
}
let run: string,
  template: string,
  ordinal = 0
const handles = new Set<Database.Database>()

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}
function contained(name: string): string {
  const file = path.resolve(run, name)
  assert.equal(path.dirname(file), run)
  noLinks(file)
  assert.equal(fs.realpathSync.native(path.dirname(file)), run)
  return file
}
function fixture() {
  closeDb()
  const file = contained(`${++ordinal}.sqlite`)
  fs.copyFileSync(template, file, fs.constants.COPYFILE_EXCL)
  assert.equal(fs.realpathSync.native(file), file)
  const db = initDbAtPath(file)
  handles.add(db)
  assert.equal(getDb(), db)
  return { db, file }
}
function attempt(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
  } catch (error) {
    if (error instanceof assert.AssertionError) throw error
    return { ok: false, error }
  }
}
function comparable(result: Outcome) {
  if (result.ok) return result
  const error = result.error
  return {
    ok: false,
    error:
      error instanceof Error
        ? {
            name: error.name,
            constructor: error.constructor.name,
            message: error.message,
            code: 'code' in error ? error.code : undefined,
          }
        : { primitive: error },
  }
}
function expectCode(result: Outcome, code: string) {
  assert.ok(!result.ok && result.error instanceof Error && 'code' in result.error)
  assert.equal(result.error.code, code)
}
function read(db: Database.Database, id = 'script') {
  return db
    .prepare<[string], Record<string, unknown>>('SELECT * FROM user_scripts WHERE id=?')
    .get(id)
}
function audit(db: Database.Database) {
  return db
    .prepare<[], { target: string }>(
      "SELECT target FROM proof_audit WHERE kind='OF' ORDER BY target",
    )
    .all()
    .map((row) => row.target)
}
function childState(db: Database.Database) {
  return CHILDREN.map((table) => db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all())
}
function observe(db: Database.Database, trace: string[]) {
  const descriptor = Object.getOwnPropertyDescriptor(db, 'prepare')
  const bindings: unknown[][] = [],
    results: Database.RunResult[] = []
  db.prepare = new Proxy(db.prepare, {
    apply(target, receiver, args: unknown[]) {
      const query = String(args[0])
      if (!/^\s*(?:update user_scripts|with ["`]?user_script_update_values)/i.test(query))
        return Reflect.apply(target, receiver, args)
      trace.push('prepare')
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      statement.run = new Proxy(statement.run, {
        apply(nativeRun, nativeReceiver, values: unknown[]) {
          trace.push('run')
          bindings.push(values)
          const result: Database.RunResult = Reflect.apply(nativeRun, nativeReceiver, values)
          results.push(result)
          return result
        },
      })
      return statement
    },
  })
  return {
    bindings,
    results,
    restore() {
      if (descriptor) Object.defineProperty(db, 'prepare', descriptor)
      else Reflect.deleteProperty(db, 'prepare')
    },
  }
}
function paired(
  operation: (context: Context) => unknown,
  options: { setup?: (db: Database.Database) => void; now?: unknown; readonly?: boolean } = {},
) {
  const observations = []
  for (const original of [true, false]) {
    const created = fixture()
    let db = created.db
    const trace: string[] = [],
      events: unknown[] = []
    const oldNow = Date.now,
      oldUuid = crypto.randomUUID
    let restore = () => {},
      off = () => {}
    try {
      options.setup?.(db)
      if (options.readonly) {
        closeDb()
        db = new Database(created.file, { readonly: true, fileMustExist: true })
        handles.add(db)
        db.pragma('foreign_keys=ON')
      }
      const beforeState = snapshot(db)
      Date.now = new Proxy(oldNow, {
        apply() {
          trace.push('clock')
          return Object.hasOwn(options, 'now') ? options.now : NOW
        },
      })
      crypto.randomUUID = new Proxy(oldUuid, {
        apply() {
          throw new Error('Unexpected UUID during update')
        },
      })
      off = subscribeDataChanges((event) => {
        trace.push('event')
        events.push({ ...event, inTransaction: db.inTransaction })
      })
      const observer = observe(db, trace)
      restore = observer.restore
      const old = createOldUserScriptService({ getDb, nowMillis, emitDataChanged })
      const returned = operation({
        db,
        file: created.file,
        update: original ? old.updateScript : updateScript,
        toggle: original ? old.toggleScript : toggleScript,
        raw: original ? oldUpdateUserScriptRow : updateUserScriptRow,
        observer,
        trace,
        events,
      })
      restore()
      const afterState = db.open ? snapshot(db) : 'closed'
      if (options.readonly) assert.deepEqual(afterState, beforeState)
      observations.push({
        returned,
        trace,
        events,
        bindings: observer.bindings,
        descriptors: observer.results.map((result) => Object.getOwnPropertyDescriptors(result)),
        afterState,
      })
    } finally {
      restore()
      off()
      Date.now = oldNow
      crypto.randomUUID = oldUuid
      closeDb()
      if (db.open) db.close()
    }
  }
  assert.deepEqual(observations[1], observations[0])
  return observations[1]
}
function call(context: Context, patch: unknown, ...ids: [] | [unknown]): Outcome {
  const id = ids.length ? ids[0] : 'script'
  return attempt(() => Reflect.apply(context.update, undefined, [id, patch]))
}
function raw(
  context: Context,
  columns: readonly UserScriptUpdateColumn[],
  values: readonly unknown[],
): Outcome {
  const outcome = attempt(() =>
    Reflect.apply(context.raw, undefined, [context.db, columns, values]),
  )
  const actual = context.observer.bindings.at(-1)
  assert.ok(actual)
  assert.equal(actual.length, values.length)
  values.forEach((value, index) =>
    assert.ok(Object.is(actual[index], value), `raw argument ${index}`),
  )
  if (outcome.ok) assert.equal(outcome.value, context.observer.results.at(-1))
  return outcome
}

before(() => {
  assert.ok(process.versions.electron, 'Actual installed Electron ABI required')
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(path.basename(process.cwd()), 'algo-electron')
  noLinks(ROOT)
  fs.mkdirSync(ROOT, { recursive: true })
  run = fs.mkdtempSync(path.join(ROOT, 'case-'))
  noLinks(run)
  assert.equal(fs.realpathSync.native(run), run)
  assert.equal(path.dirname(run), fs.realpathSync.native(ROOT))
  template = contained('template.sqlite')
  const db = initDbAtPath(template)
  handles.add(db)
  try {
    for (const id of ['script', 'other', 'tombstone'])
      insert(db, {
        id,
        identity_name: id,
        namespace: id,
        deleted_at: id === 'tombstone' ? 0 : null,
      })
    insert(db, { id: null, namespace: null, identity_name: 'anonymous' })
    db.exec(
      "INSERT INTO user_script_values VALUES ('v','script','key','1',0,1); INSERT INTO user_script_resources(id,script_id,resource_kind,resource_key,declaration_order,source_url,content_blob,created_at,updated_at) VALUES ('r','script','resource','asset',0,'https://example.test/asset',X'00FF',0,1); INSERT INTO user_script_host_permissions(id,script_id,host_pattern,granted_at) VALUES ('h','script','example.test',0); INSERT INTO user_script_update_state(script_id,updated_at) VALUES ('script',0)",
    )
    db.exec('CREATE TABLE proof_audit(sequence INTEGER PRIMARY KEY,kind TEXT,target TEXT)')
    for (const key of RAW_KEYS)
      db.exec(
        `CREATE TRIGGER proof_of_${key} AFTER UPDATE OF ${key} ON user_scripts BEGIN INSERT INTO proof_audit(kind,target) VALUES ('OF','${key}'); END`,
      )
    console.log(
      JSON.stringify({
        run,
        electron: process.versions.electron,
        node: process.versions.node,
        modules: process.versions.modules,
        sqlite: db.prepare('SELECT sqlite_version()').pluck().get(),
      }),
    )
    db.pragma('wal_checkpoint(TRUNCATE)')
  } finally {
    closeDb()
  }
})
after(() => {
  closeDb()
  for (const db of handles) if (db.open) db.close()
  assert.equal([...handles].filter((db) => db.open).length, 0)
  console.log(
    `[EVIDENCE] Native script-update fresh fixtures retained: ${run}; ${handles.size} handles closed`,
  )
})

test('native single/full/sparse patches retain 27 columns, selected-only UPDATE OF and original binding order', () => {
  const patches: Record<string, unknown>[] = [
    ...FIELDS.map((key) => ({ [key]: FULL[key] })),
    { ...FULL },
    { include_rules_json: FULL.include_rules_json, code: FULL.code },
    { icon_url: FULL.icon_url, enabled: false },
  ]
  for (const patch of patches)
    paired((context) => {
      const previous = read(context.db),
        children = childState(context.db)
      const result = call(context, patch)
      assert.deepEqual(result, { ok: true, value: true })
      const selected = FIELDS.filter((key) => Object.hasOwn(patch, key))
      const expected = { ...previous, updated_at: NOW }
      for (const key of selected)
        Reflect.set(expected, key, FLAGS.has(key) ? (patch[key] ? 1 : 0) : patch[key])
      const stored = read(context.db)
      assert.deepEqual(stored, expected)
      assert.deepEqual(Object.keys(stored ?? {}), [...RAW_KEYS])
      assert.deepEqual(childState(context.db), children)
      assert.deepEqual(audit(context.db), [...selected, 'updated_at'].sort())
      const expectedArgs = [
        ...selected.map((key) => (FLAGS.has(key) ? (patch[key] ? 1 : 0) : patch[key])),
        NOW,
        'script',
      ]
      assert.deepEqual(context.observer.bindings, [expectedArgs])
      assert.equal(context.observer.bindings[0].length, selected.length + 2)
      assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
      return comparable(result)
    })
})

test('native empty patches still clock but never prepare, while toggle and unchanged-value writes retain native changes', () => {
  for (const patch of [
    {},
    { unknown: 'ignored' },
    Object.fromEntries(FIELDS.map((key) => [key, undefined])),
  ])
    paired((context) => {
      const previous = snapshot(context.db)
      assert.deepEqual(call(context, patch, Symbol('unbound id')), { ok: true, value: true })
      assert.deepEqual(context.trace, ['clock'])
      assert.deepEqual(context.events, [])
      assert.deepEqual(snapshot(context.db), previous)
    })
  paired(
    (context) => {
      const previous = read(context.db)
      assert.equal(context.update('script', { name: 'Display' }), true)
      assert.deepEqual(read(context.db), previous)
      assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
    },
    { now: 1 },
  )
  paired((context) => {
    assert.equal(context.toggle('script', false), true)
    assert.equal(read(context.db)?.enabled, 0)
    assert.deepEqual(audit(context.db), ['enabled', 'updated_at'])
    assert.deepEqual(context.observer.bindings, [[0, NOW, 'script']])
  })
})

test('native missing, tombstone and NULL equality return false; literal stored IDs still update', () => {
  for (const id of ['missing', 'tombstone', null, undefined])
    paired((context) => {
      const previous = snapshot(context.db)
      assert.deepEqual(call(context, { name: 'new' }, id), { ok: true, value: false })
      assert.deepEqual(context.events, [])
      assert.deepEqual(snapshot(context.db).rows, previous.rows)
    })
  for (const id of ['', "quote'_%中文😀", 'with\0nul', 'lone\ud800'])
    paired(
      (context) => {
        assert.deepEqual(call(context, { name: 'literal' }, id), { ok: true, value: true })
        assert.equal(read(context.db, id)?.name, 'literal')
      },
      {
        setup: (db) => {
          insert(db, { id, identity_name: 'literal', namespace: 'literal' })
        },
      },
    )
})

test('native raw clocks, selected undefined and containers retain storage/error and first-invalid ordering', () => {
  for (const now of [0, 0.25, 9223372036854775807n, Buffer.from([0, 255]), null, undefined])
    paired((context) => {
      const result = raw(context, ['description', 'updated_at'], ['new', now, 'script'])
      if (now === null || now === undefined) expectCode(result, 'SQLITE_CONSTRAINT_NOTNULL')
      else assert.equal(result.ok, true)
      return comparable(result)
    })
  for (const values of [
    [undefined, 17, 'script'],
    [[], 17, 'script'],
    [['one', 'two'], 17, 'script'],
  ])
    paired((context) => comparable(raw(context, ['description', 'updated_at'], values)))
  paired((context) => {
    const values = [['icon-first', 'code-second'], [], 17, 'script']
    const result = raw(context, ['icon_url', 'code', 'updated_at'], values)
    assert.equal(result.ok, true)
    expectStorage(context.db, { icon_url: 'icon-first', code: 'code-second', updated_at: 17 })
    return comparable(result)
  })
  paired((context) => {
    const first = new Error('first container'),
      second = new Error('second container'),
      marks: string[] = []
    const left = Object.defineProperty([0], 0, {
      get() {
        marks.push('first')
        throw first
      },
    })
    const right = Object.defineProperty([0], 0, {
      get() {
        marks.push('second')
        throw second
      },
    })
    const result = raw(context, ['icon_url', 'code', 'updated_at'], [left, right, 17, 'script'])
    assert.ok(!result.ok)
    assert.equal(result.error, first)
    assert.deepEqual(marks, ['first'])
    // Preserve raw identities above, but remove getter-bearing containers from the comparison snapshot.
    context.observer.bindings.length = 0
    return comparable(result)
  })
})

function expectStorage(db: Database.Database, expected: Record<string, unknown>): void {
  const stored = read(db)
  assert.ok(stored)
  for (const [key, value] of Object.entries(expected)) assert.deepEqual(stored[key], value)
}

test('native getter selection happens before prepare, includes second undefined and never enumerates input', () => {
  paired((context) => {
    let reads = 0
    const patch = new Proxy(
      Object.defineProperty({}, 'description', {
        get() {
          context.trace.push(`description:${++reads}`)
          return reads === 1 ? 'selected' : undefined
        },
      }),
      {
        ownKeys() {
          throw new Error('input enumeration')
        },
      },
    )
    assert.deepEqual(call(context, patch), { ok: true, value: true })
    assert.deepEqual(context.trace, [
      'clock',
      'description:1',
      'description:2',
      'prepare',
      'run',
      'event',
    ])
    assert.equal(read(context.db)?.description, null)
    assert.deepEqual(context.observer.bindings, [[undefined, NOW, 'script']])
  })
  paired((context) => {
    const sentinel = new Error('late getter'),
      patch = { name: Symbol('invalid bind') }
    Object.defineProperty(patch, 'auto_update_enabled', {
      get() {
        throw sentinel
      },
    })
    const result = call(context, patch)
    assert.ok(!result.ok)
    assert.equal(result.error, sentinel)
    assert.deepEqual(context.trace, ['clock'])
    assert.deepEqual(context.events, [])
    return comparable(result)
  })
})

test('native isolated NOT NULL/CHECK and trigger-induced UNIQUE failures preserve parent and children', () => {
  for (const [patch, code] of [
    [{ name: null }, 'SQLITE_CONSTRAINT_NOTNULL'],
    [{ include_rules_json: '{}' }, 'SQLITE_CONSTRAINT_CHECK'],
    [{ name: null, include_rules_json: '{}' }, 'SQLITE_CONSTRAINT_NOTNULL'],
  ] as const)
    paired((context) => {
      const previous = snapshot(context.db),
        result = call(context, patch)
      expectCode(result, code)
      assert.deepEqual(snapshot(context.db).rows, previous.rows)
      assert.deepEqual(context.events, [])
      return comparable(result)
    })
  paired((context) => {
    const previous = snapshot(context.db),
      result = raw(context, ['auto_update_enabled', 'updated_at'], [2, 17, 'script'])
    expectCode(result, 'SQLITE_CONSTRAINT_CHECK')
    assert.deepEqual(snapshot(context.db).rows, previous.rows)
    return comparable(result)
  })
  paired(
    (context) => {
      const previous = snapshot(context.db),
        result = call(context, { name: 'collision' })
      expectCode(result, 'SQLITE_CONSTRAINT_UNIQUE')
      assert.deepEqual(snapshot(context.db).rows, previous.rows)
      assert.deepEqual(context.events, [])
      return comparable(result)
    },
    {
      setup: (db) =>
        db.exec(
          "CREATE TRIGGER proof_unique AFTER UPDATE OF name ON user_scripts BEGIN UPDATE user_scripts SET namespace='other',identity_name='other' WHERE id=NEW.id; END",
        ),
    },
  )
})

test('native IGNORE/FAIL/ABORT and AFTER mutation/deletion retain result, partial audit and cascade behavior', () => {
  for (const mode of ['IGNORE', 'FAIL', 'ABORT'])
    paired(
      (context) => {
        const previous = read(context.db),
          result = call(context, { name: 'new' })
        assert.deepEqual(read(context.db), previous)
        assert.deepEqual(context.events, [])
        assert.equal(
          context.db.prepare("SELECT COUNT(*) FROM proof_audit WHERE kind='BEFORE'").pluck().get(),
          mode === 'ABORT' ? 0 : 1,
        )
        if (mode === 'IGNORE') assert.deepEqual(result, { ok: true, value: false })
        else expectCode(result, 'SQLITE_CONSTRAINT_TRIGGER')
        return comparable(result)
      },
      {
        setup: (db) =>
          db.exec(
            `CREATE TRIGGER proof_before BEFORE UPDATE ON user_scripts BEGIN INSERT INTO proof_audit(kind,target) VALUES ('BEFORE',OLD.id); SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'update refused'"}); END`,
          ),
      },
    )
  for (const mode of ['modify', 'delete'])
    paired(
      (context) => {
        assert.deepEqual(call(context, { name: 'new' }), { ok: true, value: true })
        assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
        if (mode === 'modify') assert.equal(read(context.db)?.description, 'from trigger')
        else {
          assert.equal(read(context.db), undefined)
          assert.ok(childState(context.db).every((rows) => rows.length === 0))
        }
      },
      {
        setup: (db) =>
          db.exec(
            `CREATE TRIGGER proof_after AFTER UPDATE OF name ON user_scripts BEGIN ${mode === 'modify' ? "UPDATE user_scripts SET description='from trigger' WHERE id=NEW.id" : 'DELETE FROM user_scripts WHERE id=NEW.id'}; END`,
          ),
      },
    )
})

test('native read-only and query_only writes fail even on missing targets while empty repository patch stays true', () => {
  for (const readonly of [false, true])
    for (const id of ['script', 'missing'])
      paired(
        (context) => {
          const result = raw(context, ['name', 'updated_at'], ['new', 17, id])
          expectCode(result, 'SQLITE_READONLY')
          assert.deepEqual(context.events, [])
          return comparable(result)
        },
        readonly ? { readonly } : { setup: (db) => db.pragma('query_only=ON') },
      )
  paired(
    (context) => {
      assert.deepEqual(call(context, {}), { ok: true, value: true })
      assert.deepEqual(context.trace, ['clock'])
    },
    { setup: (db) => db.pragma('query_only=ON') },
  )
})

test('native callback completes before deferred COMMIT fails and rolls back row, child state and scripts topic', () => {
  paired(
    (context) => {
      const previous = snapshot(context.db),
        marks: unknown[] = []
      const result = attempt(() =>
        runUserScriptTransaction(() => {
          const updated = context.update('script', { name: 'inside' })
          marks.push({
            updated,
            name: read(context.db)?.name,
            inTransaction: context.db.inTransaction,
            callbackFinished: true,
          })
          return updated
        }),
      )
      assert.deepEqual(marks, [
        { updated: true, name: 'inside', inTransaction: true, callbackFinished: true },
      ])
      expectCode(result, 'SQLITE_CONSTRAINT_FOREIGNKEY')
      assert.equal(context.db.inTransaction, false)
      assert.deepEqual(snapshot(context.db).rows, previous.rows)
      assert.deepEqual(context.events, [])
      return comparable(result)
    },
    {
      setup: (db) =>
        db.exec(
          "CREATE TABLE proof_parent(id TEXT PRIMARY KEY); CREATE TABLE proof_deferred(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED); CREATE TRIGGER proof_fk AFTER UPDATE OF name ON user_scripts BEGIN INSERT INTO proof_deferred VALUES ('missing'); END",
        ),
    },
  )
})

test('native nested success and caught inner rollback keep commit topics distinct without dedup masking', () => {
  paired((context) => {
    runUserScriptTransaction(() => {
      context.update('script', { name: 'outer' })
      runUserScriptTransaction(() => context.toggle('other', false))
      assert.deepEqual(context.events, [])
    })
    assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
    expectStorage(context.db, { name: 'outer' })
  })
  paired((context) => {
    const previous = read(context.db)
    runUserScriptTransaction(() => {
      const result = attempt(() =>
        runUserScriptTransaction(() => {
          context.update('script', { name: 'discarded' })
          throw new Error('inner rollback')
        }),
      )
      assert.equal(result.ok, false)
      emitDataChanged(['sites'])
    })
    assert.deepEqual(read(context.db), previous)
    assert.deepEqual(context.events, [{ tables: ['sites'], inTransaction: false }])
  })
  paired((context) => {
    const previous = snapshot(context.db)
    const result = attempt(() =>
      runUserScriptTransaction(() => {
        context.update('script', { name: 'discarded' })
        throw new Error('outer rollback')
      }),
    )
    assert.equal(result.ok, false)
    assert.deepEqual(snapshot(context.db).rows, previous.rows)
    assert.deepEqual(context.events, [])
    return comparable(result)
  })
})

test('native partial autocommit, guarded throw and synchronous listener reentrancy preserve earlier updates', () => {
  paired((context) => {
    context.update('script', { name: 'committed' })
    const result = call(context, { name: null }, 'other')
    expectCode(result, 'SQLITE_CONSTRAINT_NOTNULL')
    expectStorage(context.db, { name: 'committed' })
    assert.equal(context.events.length, 1)
    return comparable(result)
  })
  paired((context) => {
    let entered = false
    const marks: unknown[] = []
    const offThrow = subscribeDataChanges(() => {
      throw new Error('guarded subscriber')
    })
    const offNested = subscribeDataChanges(() => {
      if (entered) return
      entered = true
      marks.push(read(context.db)?.name, context.toggle('other', false))
    })
    try {
      assert.equal(context.update('script', { name: 'visible' }), true)
    } finally {
      offNested()
      offThrow()
    }
    assert.deepEqual(marks, ['visible', true])
    assert.equal(context.events.length, 2)
  })
})

test('native closed, replacement and reopened supplied/current handles retain lifecycle ownership', () => {
  paired((context) => {
    assert.equal(context.update('script', { name: 'first' }), true)
    closeDb()
    const closed = attempt(() =>
      context.raw(context.db, ['name', 'updated_at'], ['closed', 17, 'script']),
    )
    const missing = call(context, { name: 'closed' })
    assert.equal(closed.ok, false)
    assert.equal(missing.ok, false)
    const replacement = fixture()
    assert.equal(context.update('script', { name: 'replacement' }), true)
    assert.equal(read(replacement.db)?.name, 'replacement')
    closeDb()
    const reopened = initDbAtPath(context.file)
    handles.add(reopened)
    assert.equal(read(reopened)?.name, 'first')
    assert.equal(context.update('script', { name: 'reopened' }), true)
    assert.equal(read(reopened)?.name, 'reopened')
    closeDb()
    return [comparable(closed), comparable(missing)]
  })
})

test('native 4/8 MiB Unicode source keeps bytes and content while unselected columns and children remain', () => {
  for (const bytes of [4 * 1024 * 1024, 8 * 1024 * 1024])
    paired((context) => {
      const code = '😀'.repeat(bytes / 4),
        previous = read(context.db),
        children = childState(context.db)
      assert.equal(context.update('script', { code }), true)
      const stored = read(context.db)
      assert.ok(stored && typeof stored.code === 'string')
      assert.deepEqual(stored, { ...previous, code, updated_at: NOW })
      assert.equal(Buffer.byteLength(stored.code), bytes)
      assert.equal(
        crypto.createHash('sha256').update(stored.code).digest('hex'),
        crypto.createHash('sha256').update(code).digest('hex'),
      )
      assert.deepEqual(childState(context.db), children)
    })
})

function wrongDirect(
  db: Database.Database,
  columns: readonly UserScriptUpdateColumn[],
  values: readonly unknown[],
) {
  const assignments: Partial<Record<UserScriptUpdateColumn, SQL>> = {},
    bindings: Record<string, unknown> = {}
  columns.forEach((key, index) => {
    assignments[key] = sql`${sql.placeholder(key)}`
    bindings[key] = values[index]
  })
  bindings.id = values[columns.length]
  return createDrizzleClient(db)
    .update(userScripts)
    .set(assignments)
    .where(and(eq(userScripts.id, sql`${sql.placeholder('id')}`), isNull(userScripts.deleted_at)))
    .prepare()
    .run(bindings)
}
test('native wrong schema-order SET succeeds but container bindings store different columns', () => {
  const observed = []
  for (const wrong of [false, true]) {
    const { db } = fixture()
    try {
      const columns = ['icon_url', 'code', 'updated_at'] as const,
        values = [['icon-first', 'code-second'], [], 17, 'script']
      const result: Database.RunResult = wrong
        ? wrongDirect(db, columns, values)
        : Reflect.apply(oldUpdateUserScriptRow, undefined, [db, columns, values])
      assert.equal(result.changes, 1)
      observed.push(read(db))
    } finally {
      closeDb()
    }
  }
  assert.notDeepEqual(observed[0], observed[1])
  assert.equal(observed[0]?.icon_url, 'icon-first')
  assert.equal(observed[0]?.code, 'code-second')
  assert.equal(observed[0]?.updated_at, 17)
  assert.equal(observed[1]?.icon_url, 'code-second')
  assert.equal(observed[1]?.code, '17.0')
  assert.equal(observed[1]?.updated_at, 'icon-first')
})
