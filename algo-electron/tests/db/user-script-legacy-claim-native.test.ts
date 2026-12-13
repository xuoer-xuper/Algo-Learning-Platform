import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import Database from 'better-sqlite3'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  runUserScriptTransaction,
  updateScriptWithLegacyClaim,
} from '../../electron/db/repositories/userScript/mutations'
import {
  prepareLegacyUserScriptClaim,
  updateClaimedUserScriptContent,
} from '../../electron/db/repositories/userScript/legacy-claim'
import {
  emitDataChanged,
  subscribeDataChanges,
  withDataChangeTransaction,
} from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import { createOldLegacyService } from './user-script-legacy-claim-oracle'
import { insert, RAW_KEYS, snapshot } from './user-script-list-fixture'

const ROOT = path.resolve('tmp', 'user-script-legacy-claim-native')
const NAMESPACE = 'urn:legacy:test'
const NOW = 1768443630123
const CONTENT = {
  description: 'New description',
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
  code: '/* new source */',
  file_path: '/synthetic/new.js',
}
const FIELDS = Object.keys(CONTENT) as Array<keyof typeof CONTENT>
const CHILDREN = [
  'user_script_values',
  'user_script_resources',
  'user_script_host_permissions',
  'user_script_update_state',
] as const
type Context = {
  db: Database.Database
  file: string
  update: typeof updateScriptWithLegacyClaim
  trace: string[]
  bindings: unknown[][]
  events: unknown[]
}
let run: string,
  template: string,
  ordinal = 0
const handles = new Set<Database.Database>()

function noLinks(target: string) {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}
function owned(name: string) {
  const file = path.resolve(run, name)
  assert.equal(path.dirname(file), run)
  noLinks(file)
  assert.equal(fs.realpathSync.native(path.dirname(file)), run)
  return file
}
function fixture() {
  closeDb()
  const file = owned(`${++ordinal}.sqlite`)
  fs.copyFileSync(template, file, fs.constants.COPYFILE_EXCL)
  const db = initDbAtPath(file)
  handles.add(db)
  assert.equal(getDb(), db)
  return { db, file }
}
function row(db: Database.Database) {
  return db
    .prepare<[], Record<string, unknown>>("SELECT * FROM user_scripts WHERE id='script'")
    .get()
}
function children(db: Database.Database) {
  return CHILDREN.map((table) => db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all())
}
function observe(db: Database.Database, trace: string[]) {
  const descriptor = Object.getOwnPropertyDescriptor(db, 'prepare')
  const bindings: unknown[][] = []
  db.prepare = new Proxy(db.prepare, {
    apply(target, receiver, args: unknown[]) {
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      if (!/\bupdate\s+["`]?user_scripts/i.test(String(args[0]))) return statement
      trace.push('prepare')
      statement.run = new Proxy(statement.run, {
        apply(nativeRun, nativeReceiver, values: unknown[]) {
          trace.push('run')
          bindings.push(values)
          return Reflect.apply(nativeRun, nativeReceiver, values)
        },
      })
      return statement
    },
  })
  return {
    bindings,
    restore() {
      if (descriptor) Object.defineProperty(db, 'prepare', descriptor)
      else Reflect.deleteProperty(db, 'prepare')
    },
  }
}
function paired(operation: (context: Context) => unknown, setup?: (db: Database.Database) => void) {
  const results = []
  for (const original of [true, false]) {
    const { db, file } = fixture()
    const trace: string[] = [],
      events: unknown[] = []
    const oldNow = Date.now
    let restore = () => {},
      off = () => {},
      ticks = 0
    try {
      setup?.(db)
      Date.now = () => {
        trace.push('clock')
        return NOW + ticks++
      }
      const observer = observe(db, trace)
      restore = observer.restore
      off = subscribeDataChanges((event) => {
        trace.push('event')
        events.push({ ...event, inTransaction: getDb().inTransaction })
      })
      const old = createOldLegacyService({
        getDb,
        nowMillis,
        emitDataChanged,
        withDataChangeTransaction,
      })
      const returned = operation({
        db,
        file,
        update: original ? old.updateScriptWithLegacyClaim : updateScriptWithLegacyClaim,
        trace,
        events,
        bindings: observer.bindings,
      })
      restore()
      results.push({
        returned,
        trace,
        events,
        bindings: observer.bindings,
        state: db.open ? snapshot(db) : 'closed',
      })
    } finally {
      restore()
      off()
      Date.now = oldNow
      closeDb()
      if (db.open) db.close()
    }
  }
  assert.deepEqual(results[1], results[0])
}
function deferred(db: Database.Database) {
  db.exec(
    "CREATE TABLE proof_parent(id TEXT PRIMARY KEY); CREATE TABLE proof_deferred(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED); CREATE TRIGGER proof_fk AFTER UPDATE OF code ON user_scripts BEGIN INSERT INTO proof_deferred VALUES ('missing'); END",
  )
}

before(() => {
  assert.ok(process.versions.electron, 'Actual installed Electron ABI required')
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(path.basename(process.cwd()), 'algo-electron')
  noLinks(ROOT)
  fs.mkdirSync(ROOT, { recursive: true })
  run = fs.mkdtempSync(path.join(ROOT, 'run-'))
  noLinks(run)
  assert.equal(fs.realpathSync.native(run), run)
  template = owned('template.sqlite')
  const db = initDbAtPath(template)
  handles.add(db)
  try {
    insert(db, {
      namespace: null,
      identity_name: 'Helper',
      name: 'User title',
      enabled: 0,
      auto_update_enabled: 0,
      site_ids_json: '["kept"]',
    })
    insert(db, { id: 'tombstone', namespace: null, identity_name: 'Deleted', deleted_at: 0 })
    db.exec(
      "INSERT INTO user_script_values VALUES ('v','script','key','1',0,1); INSERT INTO user_script_resources(id,script_id,resource_kind,resource_key,declaration_order,source_url,content_blob,created_at,updated_at) VALUES ('r','script','resource','asset',0,'https://example.test/asset',X'00FF',0,1); INSERT INTO user_script_host_permissions(id,script_id,host_pattern,granted_at) VALUES ('h','script','example.test',0); INSERT INTO user_script_update_state(script_id,updated_at) VALUES ('script',0)",
    )
    db.exec('CREATE TABLE proof_columns(target TEXT)')
    for (const key of RAW_KEYS)
      db.exec(
        `CREATE TRIGGER proof_of_${key} AFTER UPDATE OF ${key} ON user_scripts BEGIN INSERT INTO proof_columns VALUES ('${key}'); END`,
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
  const leaked = [...handles].filter((db) => db.open)
  for (const db of leaked) db.close()
  assert.equal(leaked.length, 0)
  console.log(
    `[EVIDENCE] Native legacy-claim fixtures retained: ${run}; ${handles.size} handles closed`,
  )
})

test('native selected fields keep all 27 columns, populated children, UPDATE OF targets and both ordered raw vectors', () => {
  for (const patch of [
    ...FIELDS.map((key) => ({ [key]: CONTENT[key] })),
    { ...CONTENT },
    { code: CONTENT.code, noframes: false, description: null },
  ])
    paired((context) => {
      const beforeRow = row(context.db),
        beforeChildren = children(context.db)
      assert.equal(Reflect.apply(context.update, undefined, ['script', NAMESPACE, patch]), true)
      const selected = FIELDS.filter((key) => Object.hasOwn(patch, key))
      const expected = { ...beforeRow, namespace: NAMESPACE, updated_at: NOW + 1 }
      for (const key of selected)
        Reflect.set(
          expected,
          key,
          key === 'noframes' ? (Reflect.get(patch, key) ? 1 : 0) : Reflect.get(patch, key),
        )
      assert.deepEqual(row(context.db), expected)
      assert.deepEqual(Object.keys(row(context.db) ?? {}), [...RAW_KEYS])
      assert.deepEqual(children(context.db), beforeChildren)
      assert.deepEqual(
        context.db.prepare('SELECT target FROM proof_columns ORDER BY target').pluck().all(),
        [...selected, 'namespace', 'updated_at', 'updated_at'].sort(),
      )
      assert.deepEqual(context.bindings, [
        [NAMESPACE, NOW, 'script'],
        [
          ...selected.map((key) =>
            key === 'noframes' ? (Reflect.get(patch, key) ? 1 : 0) : Reflect.get(patch, key),
          ),
          NOW + 1,
          'script',
          NAMESPACE,
        ],
      ])
      assert.deepEqual(context.trace, [
        'prepare',
        'clock',
        'run',
        'clock',
        'prepare',
        'run',
        'event',
      ])
      assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
    })
})

test('native empty/ignored/undefined content rolls claim back without a second clock or notification', () => {
  for (const patch of [
    {},
    { unknown: 1 },
    { code: undefined },
    { name: 'ignored', enabled: true, auto_update_enabled: true, site_ids_json: '[]' },
  ])
    paired((context) => {
      const previous = snapshot(context.db).rows
      assert.equal(Reflect.apply(context.update, undefined, ['script', NAMESPACE, patch]), false)
      assert.deepEqual(snapshot(context.db).rows, previous)
      assert.deepEqual(context.trace, ['prepare', 'clock', 'run'])
      assert.deepEqual(context.events, [])
    })
})

test('native canonical UNIQUE conflict, inactive/missing target and changed namespace roll back without reading content prematurely', () => {
  for (const id of ['absent', 'tombstone'])
    paired((context) => {
      const previous = snapshot(context.db).rows
      const patch = {
        get code(): string {
          throw new Error('Content must remain unread')
        },
      }
      assert.equal(context.update(id, NAMESPACE, patch), false)
      assert.deepEqual(snapshot(context.db).rows, previous)
      assert.deepEqual(context.trace, ['prepare', 'clock', 'run'])
    })
  for (const setup of [
    (db: Database.Database) => {
      insert(db, { id: 'canonical', namespace: NAMESPACE, identity_name: 'Helper' })
    },
    (db: Database.Database) => {
      db.exec(
        "CREATE TRIGGER proof_redirect AFTER UPDATE OF namespace ON user_scripts BEGIN UPDATE user_scripts SET namespace='urn:redirected' WHERE id=NEW.id; END",
      )
    },
    (db: Database.Database) => {
      db.exec(
        "CREATE TRIGGER proof_content BEFORE UPDATE OF code ON user_scripts BEGIN SELECT RAISE(ABORT,'content refused'); END",
      )
    },
  ])
    paired((context) => {
      const previous = snapshot(context.db).rows
      assert.equal(context.update('script', NAMESPACE, { code: 'new' }), false)
      assert.deepEqual(snapshot(context.db).rows, previous)
      assert.deepEqual(context.events, [])
    }, setup)
})

test('native completed top-level callback still returns false after an actual deferred-FK COMMIT failure', () => {
  paired((context) => {
    const previous = snapshot(context.db).rows,
      completed: unknown[] = []
    const transaction = context.db.transaction
    context.db.transaction = new Proxy(transaction, {
      apply(target, receiver, args: unknown[]) {
        const callback = args[0]
        assert.equal(typeof callback, 'function')
        return Reflect.apply(target, receiver, [
          new Proxy(callback as (...values: unknown[]) => unknown, {
            apply(operation, callbackReceiver, values: unknown[]) {
              const value: unknown = Reflect.apply(operation, callbackReceiver, values)
              completed.push({
                value,
                namespace: row(context.db)?.namespace,
                code: row(context.db)?.code,
                inTransaction: context.db.inTransaction,
              })
              return value
            },
          }),
          ...args.slice(1),
        ])
      },
    })
    try {
      assert.equal(context.update('script', NAMESPACE, { code: 'pending' }), false)
    } finally {
      context.db.transaction = transaction
    }
    assert.deepEqual(completed, [
      { value: undefined, namespace: NAMESPACE, code: 'pending', inTransaction: true },
    ])
    assert.equal(context.db.inTransaction, false)
    assert.deepEqual(snapshot(context.db).rows, previous)
    assert.deepEqual(context.events, [])
  }, deferred)
})

test('native nested success is rolled back by outer callback and actual COMMIT errors', () => {
  for (const commit of [false, true])
    paired(
      (context) => {
        const previous = snapshot(context.db).rows,
          completed: unknown[] = []
        assert.throws(
          () =>
            runUserScriptTransaction(() => {
              const updated = context.update('script', NAMESPACE, { code: 'pending' })
              completed.push({
                updated,
                namespace: row(context.db)?.namespace,
                inTransaction: context.db.inTransaction,
              })
              assert.deepEqual(context.events, [])
              if (!commit) throw new Error('outer callback refused')
            }),
          commit ? { code: 'SQLITE_CONSTRAINT_FOREIGNKEY' } : /outer callback refused/,
        )
        assert.deepEqual(completed, [{ updated: true, namespace: NAMESPACE, inTransaction: true }])
        assert.deepEqual(snapshot(context.db).rows, previous)
        assert.deepEqual(context.events, [])
      },
      commit ? deferred : undefined,
    )
})

test('native caught inner rollback followed by sites-only outer success cannot leak the scripts topic', () => {
  paired((context) => {
    const previous = snapshot(context.db).rows
    runUserScriptTransaction(() => {
      assert.throws(
        () =>
          runUserScriptTransaction(() => {
            assert.equal(context.update('script', NAMESPACE, { code: 'discarded' }), true)
            throw new Error('inner rollback')
          }),
        /inner rollback/,
      )
      emitDataChanged(['sites'])
    })
    assert.deepEqual(snapshot(context.db).rows, previous)
    assert.deepEqual(context.events, [{ tables: ['sites'], inTransaction: false }])
  })
  paired((context) => {
    runUserScriptTransaction(() => {
      assert.equal(context.update('script', NAMESPACE, { code: 'committed' }), true)
      assert.deepEqual(context.events, [])
    })
    assert.equal(row(context.db)?.code, 'committed')
    assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
  })
})

test('native query_only prevents actual wrapper writes and preserves rows/topics', () => {
  paired(
    (context) => {
      const previous = snapshot(context.db).rows
      assert.equal(context.update('script', NAMESPACE, { code: 'refused' }), false)
      assert.deepEqual(snapshot(context.db).rows, previous)
      assert.deepEqual(context.events, [])
    },
    (db) => {
      db.pragma('query_only=ON')
    },
  )
})

test('native readonly explicit handles reject both query helpers without changing ownership', () => {
  const { file } = fixture()
  closeDb()
  const db = new Database(file, { readonly: true, fileMustExist: true })
  handles.add(db)
  try {
    const previous = snapshot(db)
    const old = createOldLegacyService({
      getDb: () => db,
      nowMillis,
      emitDataChanged,
      withDataChangeTransaction,
    })
    assert.equal(old.updateScriptWithLegacyClaim('script', NAMESPACE, { code: 'refused' }), false)
    assert.throws(() => prepareLegacyUserScriptClaim(db).run(NAMESPACE, NOW, 'script'), {
      code: 'SQLITE_READONLY',
    })
    assert.throws(
      () =>
        updateClaimedUserScriptContent(
          db,
          ['code', 'updated_at'],
          ['refused', NOW, 'script'],
          NAMESPACE,
        ),
      { code: 'SQLITE_READONLY' },
    )
    assert.deepEqual(snapshot(db).rows, previous.rows)
    assert.equal(db.open, true)
  } finally {
    db.close()
  }
})

test('native closed provider, replacement and reopen never retain a stale connection', () => {
  paired((context) => {
    assert.equal(context.update('script', NAMESPACE, { code: 'first' }), true)
    closeDb()
    assert.equal(context.update('script', 'local:ignored', { code: 'unused' }), false)
    assert.throws(
      () => context.update('script', NAMESPACE, { code: 'closed' }),
      /Database not initialized/,
    )
    assert.throws(() => prepareLegacyUserScriptClaim(context.db))
    const replacement = fixture()
    assert.equal(context.update('script', NAMESPACE, { code: 'replacement' }), true)
    assert.equal(row(replacement.db)?.code, 'replacement')
    closeDb()
    const reopened = initDbAtPath(context.file)
    handles.add(reopened)
    assert.equal(row(reopened)?.code, 'first')
    assert.equal(context.update('script', NAMESPACE, { code: 'must not reclaim' }), false)
    assert.equal(row(reopened)?.code, 'first')
    closeDb()
  })
})
