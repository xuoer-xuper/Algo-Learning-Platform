import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import Database from 'better-sqlite3'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { runUserScriptTransaction } from '../../electron/db/repositories/userScript/mutations'
import {
  findUserScriptValueIdentityRow,
  prepareInsertUserScriptValueRow,
  prepareUpdateUserScriptValueRow,
} from '../../electron/db/repositories/userScript/value-set'
import { setUserScriptValue } from '../../electron/db/repositories/userScriptRuntimeRepository'
import { emitDataChanged, subscribeDataChanges } from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import {
  createUserScriptValueSetOracle,
  oldFindUserScriptValueIdentityRow,
  oldPrepareInsertUserScriptValueRow,
  oldPrepareUpdateUserScriptValueRow,
} from './user-script-value-set-oracle'

const ROOT = path.resolve('tmp', 'user-script-value-set-native')
const NOW = 1_730_000_000_123
const UUID = '11111111-1111-4111-8111-111111111111'
const handles = new Set<Database.Database>()
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type SetValue = typeof setUserScriptValue
type ObserverOptions = {
  transformResult?: (result: Database.RunResult) => unknown
  afterGet?: () => void
}
let run: string
let template: string
let ordinal = 0

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}

function tracked(handle: Database.Database): Database.Database {
  handles.add(handle)
  return handle
}

function fixture() {
  closeDb()
  const file = path.join(run, `${++ordinal}.sqlite`)
  assert.equal(path.dirname(file), run)
  noLinks(file)
  fs.copyFileSync(template, file, fs.constants.COPYFILE_EXCL)
  const db = tracked(initDbAtPath(file))
  assert.equal(getDb(), db)
  return { db, file }
}

function attempt(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
  } catch (error) {
    // An assertion in a test callback must never become two equally failing oracles.
    if (error instanceof assert.AssertionError) throw error
    return { ok: false, error }
  }
}

function comparable(outcome: Outcome): Outcome {
  if (outcome.ok || !(outcome.error instanceof Error)) return outcome
  return {
    ok: false,
    error: {
      name: outcome.error.name,
      message: outcome.error.message,
      code: 'code' in outcome.error ? outcome.error.code : undefined,
    },
  }
}

function expectCode(outcome: Outcome, code: string): void {
  assert.ok(!outcome.ok)
  assert.ok(typeof outcome.error === 'object' && outcome.error !== null && 'code' in outcome.error)
  assert.equal(outcome.error.code, code)
}

function snapshot(db: Database.Database) {
  return {
    values: db.prepare('SELECT * FROM user_script_values ORDER BY rowid').all(),
    parents: db.prepare('SELECT * FROM user_scripts ORDER BY rowid').all(),
    resources: db.prepare('SELECT * FROM user_script_resources ORDER BY rowid').all(),
    permissions: db.prepare('SELECT * FROM user_script_host_permissions ORDER BY rowid').all(),
    updates: db.prepare('SELECT * FROM user_script_update_state ORDER BY rowid').all(),
    audit: db.prepare('SELECT * FROM proof_audit ORDER BY rowid').all(),
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    counters: db.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    inTransaction: db.inTransaction,
  }
}

function observe(db: Database.Database, trace: string[]) {
  const descriptor = Object.getOwnPropertyDescriptor(db, 'prepare')
  const queries: string[] = []
  const bindings: unknown[][] = []
  const results: Database.RunResult[] = []
  const failures: unknown[] = []
  const options: ObserverOptions = {}
  db.prepare = new Proxy(db.prepare, {
    apply(target, receiver, args: unknown[]) {
      const query = String(args[0])
      if (!/\buser_script_values\b/i.test(query)) return Reflect.apply(target, receiver, args)
      const kind = query.trim().split(/\s/, 1)[0].toLowerCase()
      queries.push(query)
      trace.push(`prepare:${kind}`)
      let statement: Database.Statement
      try {
        statement = Reflect.apply(target, receiver, args)
      } catch (error) {
        failures.push(error)
        throw error
      }
      statement.get = new Proxy(statement.get, {
        apply(nativeGet, nativeReceiver, values: unknown[]) {
          trace.push('get')
          bindings.push(values)
          try {
            const result: unknown = Reflect.apply(nativeGet, nativeReceiver, values)
            const afterGet = options.afterGet
            options.afterGet = undefined
            afterGet?.()
            return result
          } catch (error) {
            failures.push(error)
            throw error
          }
        },
      })
      statement.run = new Proxy(statement.run, {
        apply(nativeRun, nativeReceiver, values: unknown[]) {
          trace.push('run')
          bindings.push(values)
          try {
            const result: Database.RunResult = Reflect.apply(nativeRun, nativeReceiver, values)
            results.push(result)
            return options.transformResult ? options.transformResult(result) : result
          } catch (error) {
            failures.push(error)
            throw error
          }
        },
      })
      return statement
    },
  })
  return {
    queries,
    bindings,
    results,
    failures,
    options,
    restore() {
      if (descriptor) Object.defineProperty(db, 'prepare', descriptor)
      else Reflect.deleteProperty(db, 'prepare')
    },
  }
}

function api(original: boolean): SetValue {
  return original
    ? createUserScriptValueSetOracle({ getDb, crypto, nowMillis, emitDataChanged })
        .setUserScriptValue
    : setUserScriptValue
}

type Scenario = {
  db: Database.Database
  set: SetValue
  find: typeof findUserScriptValueIdentityRow
  update: typeof prepareUpdateUserScriptValueRow
  insert: typeof prepareInsertUserScriptValueRow
  trace: string[]
  events: unknown[]
  marks: unknown[]
  observer: ReturnType<typeof observe>
}

function paired(
  operation: (context: Scenario) => unknown,
  options: {
    setup?: (db: Database.Database) => void
    readonly?: boolean
    safeIntegers?: boolean
    uuid?: string
  } = {},
) {
  const observations = []
  for (const original of [true, false]) {
    const created = fixture()
    let db = created.db
    let off = () => {}
    let restore = () => {}
    const oldNow = Date.now
    const oldUuid = crypto.randomUUID
    const trace: string[] = []
    const events: unknown[] = []
    const marks: unknown[] = []
    try {
      options.setup?.(db)
      if (options.readonly) {
        closeDb()
        db = tracked(new Database(created.file, { readonly: true, fileMustExist: true }))
        db.pragma('foreign_keys=ON')
      }
      if (options.safeIntegers) db.defaultSafeIntegers(true)
      const beforeState = snapshot(db)
      Date.now = new Proxy(oldNow, {
        apply() {
          trace.push('clock')
          return NOW
        },
      })
      crypto.randomUUID = new Proxy(oldUuid, {
        apply() {
          trace.push('uuid')
          return options.uuid ?? UUID
        },
      })
      off = subscribeDataChanges((event) => {
        trace.push('event')
        events.push({ ...event, inTransaction: db.inTransaction })
      })
      const observer = observe(db, trace)
      restore = observer.restore
      const outcome = attempt(() =>
        operation({
          db,
          set: api(original),
          find: original ? oldFindUserScriptValueIdentityRow : findUserScriptValueIdentityRow,
          update: original ? oldPrepareUpdateUserScriptValueRow : prepareUpdateUserScriptValueRow,
          insert: original ? oldPrepareInsertUserScriptValueRow : prepareInsertUserScriptValueRow,
          trace,
          events,
          marks,
          observer,
        }),
      )
      if (!outcome.ok && observer.failures.length > 0)
        assert.equal(outcome.error, observer.failures.at(-1))
      restore()
      const afterState = snapshot(db)
      for (const field of ['parents', 'resources', 'permissions', 'updates', 'schema'] as const)
        assert.deepEqual(afterState[field], beforeState[field])
      observations.push({
        result: comparable(outcome),
        trace,
        bindings: observer.bindings,
        descriptors: observer.results.map((result) => Object.getOwnPropertyDescriptors(result)),
        events,
        marks,
        beforeState,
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
  const [expected, actual] = observations
  assert.ok(expected && actual)
  assert.deepEqual(actual, expected)
  return actual
}

const INSERT = {
  id: UUID,
  scriptId: 'script',
  key: 'new-key',
  valueJson: '{"raw":true}',
  now: -12.25,
}
const UPDATE = { id: 'value', valueJson: '{"raw":true}', now: -12.25 }

before(() => {
  assert.ok(process.versions.electron, 'Requires actual project Electron RUN_AS_NODE')
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(path.basename(process.cwd()), 'algo-electron')
  noLinks(ROOT)
  fs.mkdirSync(ROOT, { recursive: true })
  run = fs.mkdtempSync(path.join(ROOT, 'run-'))
  noLinks(run)
  assert.equal(path.dirname(fs.realpathSync.native(run)), fs.realpathSync.native(ROOT))
  template = path.join(run, 'template.sqlite')
  const db = tracked(initDbAtPath(template))
  const columns = db
    .prepare<[], { name: string; notnull: number }>('PRAGMA table_info(user_script_values)')
    .all()
  assert.deepEqual(
    columns.map((column) => column.name),
    ['id', 'script_id', 'value_key', 'value_json', 'created_at', 'updated_at'],
  )
  assert.equal(columns[0].notnull, 0)
  for (const [id, deleted] of [
    ['script', null],
    ['sibling', null],
    ['deleted', 0],
    [' script ', null],
  ] as const)
    db.prepare(
      `INSERT INTO user_scripts (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at,deleted_at) VALUES (?,?,'value-set-native',?,'[]','',0,1,?)`,
    ).run(id, id, id, deleted)
  for (const [id, scriptId, key] of [
    ['value', 'script', 'key'],
    [null, 'script', 'null-id'],
    ['', 'script', 'empty-id'],
    ['other', 'script', 'other'],
    ['sibling-value', 'sibling', 'key'],
    ['deleted-value', 'deleted', 'key'],
    ['literal', 'script', "中文😀' OR 1=1 --"],
    ['space', ' script ', ' key '],
  ] as const)
    db.prepare('INSERT INTO user_script_values VALUES (?,?,?,?,?,?)').run(
      id,
      scriptId,
      key,
      '{"keep":true}',
      0,
      1,
    )
  db.exec(`INSERT INTO user_script_host_permissions VALUES ('permission','script','example.com',0,NULL,NULL);
    INSERT INTO user_script_resources (id,script_id,resource_kind,resource_key,declaration_order,source_url,created_at,updated_at) VALUES ('resource','script','resource','key',0,'https://example.com/resource',0,1);
    INSERT INTO user_script_update_state (script_id,updated_at) VALUES ('script',0);
    CREATE TABLE proof_audit (message TEXT NOT NULL);`)
  closeDb()
})

after(() => {
  closeDb()
  for (const db of handles) if (db.open) db.close()
  assert.ok([...handles].every((db) => !db.open))
  console.log(
    JSON.stringify({
      evidence: run,
      electron: process.versions.electron,
      node: process.versions.node,
      modules: process.versions.modules,
      handles: handles.size,
      closed: [...handles].filter((db) => !db.open).length,
    }),
  )
})

test('native setter preserves frozen six-column rows, NULL/empty identity, tombstones and raw keys', () => {
  for (const [scriptId, key, id] of [
    ['script', 'key', 'value'],
    ['script', 'null-id', null],
    ['script', 'empty-id', ''],
    ['deleted', 'key', 'deleted-value'],
    ['script', "中文😀' OR 1=1 --", 'literal'],
    [' script ', ' key ', 'space'],
    ['script', 'new-key', UUID],
  ] as const) {
    const inserting = key === 'new-key'
    const observed = paired(({ set, observer }) => {
      const result = set(scriptId, key, { written: true })
      assert.equal(observer.queries.length, 2)
      assert.doesNotMatch(observer.queries[0], /value_json|created_at|updated_at/i)
      assert.deepEqual(observer.bindings, [
        [scriptId, key],
        inserting
          ? [UUID, scriptId, key, '{"written":true}', NOW, NOW]
          : ['{"written":true}', NOW, id],
      ])
      return result
    })
    assert.deepEqual(observed.result, { ok: true, value: id })
    assert.deepEqual(
      observed.trace,
      inserting
        ? ['clock', 'prepare:select', 'get', 'uuid', 'prepare:insert', 'run', 'event']
        : ['clock', 'prepare:select', 'get', 'prepare:update', 'run', 'event'],
    )
    assert.deepEqual(observed.events, [{ tables: ['scripts'], inTransaction: false }])
    assert.equal(observed.afterState.values.length, inserting ? 9 : 8)
    if (id === null) assert.deepEqual(observed.afterState.values, observed.beforeState.values)
    else assert.notDeepEqual(observed.afterState.values, observed.beforeState.values)
  }
})

test('native eager helpers retain exact bindings, raw timestamps and native RunResult identity', () => {
  for (const safeIntegers of [false, true])
    for (const inserting of [false, true]) {
      const observed = paired(
        ({ db, update, insert, observer, trace }) => {
          const prepared = inserting ? insert(db) : update(db)
          assert.deepEqual(trace, [`prepare:${inserting ? 'insert' : 'update'}`])
          const returned = prepared.run(inserting ? INSERT : { ...INSERT, ...UPDATE })
          assert.equal(returned, observer.results[0])
          assert.equal(Object.getPrototypeOf(returned), Object.prototype)
          assert.deepEqual(observer.bindings, [
            inserting
              ? [UUID, 'script', 'new-key', '{"raw":true}', -12.25, -12.25]
              : ['{"raw":true}', -12.25, 'value'],
          ])
          return returned
        },
        { safeIntegers },
      )
      assert.equal(observed.descriptors.length, 1)
      assert.equal(observed.descriptors[0].changes.value, 1)
      assert.equal(
        typeof observed.descriptors[0].lastInsertRowid.value,
        safeIntegers ? 'bigint' : 'number',
      )
      assert.deepEqual(observed.events, [])
    }
})

test('native query_only wrappers and readonly helpers execute both branches including NULL-ID no-op', () => {
  for (const key of ['key', 'null-id', 'new-key']) {
    const wrapper = paired(({ set }) => set('script', key, 9), {
      setup: (db) => db.pragma('query_only=ON'),
    })
    expectCode(wrapper.result, 'SQLITE_READONLY')
    assert.deepEqual(wrapper.events, [])
    assert.deepEqual(wrapper.afterState.values, wrapper.beforeState.values)
    const raw = paired(
      ({ db, find, update, insert }) => {
        const existing = find(db, 'script', key)
        return existing ? update(db).run({ ...UPDATE, id: existing.id }) : insert(db).run(INSERT)
      },
      { readonly: true },
    )
    expectCode(raw.result, 'SQLITE_READONLY')
    assert.deepEqual(raw.events, [])
    assert.deepEqual(raw.afterState.values, raw.beforeState.values)
  }
})

test('native wrapper FK/primary-key and diagnostic helper UNIQUE/CHECK failures retain original errors', () => {
  for (const [scriptId, uuid, code] of [
    ['missing-parent', UUID, 'SQLITE_CONSTRAINT_FOREIGNKEY'],
    ['script', 'value', 'SQLITE_CONSTRAINT_PRIMARYKEY'],
  ]) {
    const observed = paired(({ set }) => set(scriptId, 'new-key', 9), { uuid })
    expectCode(observed.result, code)
    assert.deepEqual(observed.events, [])
    assert.deepEqual(observed.afterState.values, observed.beforeState.values)
  }
  for (const [values, code] of [
    [{ ...INSERT, key: 'key' }, 'SQLITE_CONSTRAINT_UNIQUE'],
    [{ ...INSERT, key: '' }, 'SQLITE_CONSTRAINT_CHECK'],
    [{ ...INSERT, valueJson: 'not-json' }, 'SQLITE_CONSTRAINT_CHECK'],
  ] as const) {
    const observed = paired(({ db, insert }) => insert(db).run(values))
    expectCode(observed.result, code)
    assert.deepEqual(observed.afterState.values, observed.beforeState.values)
  }
  const update = paired(({ db, update }) => update(db).run({ ...UPDATE, valueJson: 'not-json' }))
  expectCode(update.result, 'SQLITE_CONSTRAINT_CHECK')
  assert.deepEqual(update.afterState.values, update.beforeState.values)
})

test('native IGNORE and post-lookup disappearance still notify while both result fields stay unread', () => {
  for (const key of ['key', 'new-key']) {
    const kind = key === 'key' ? 'UPDATE' : 'INSERT'
    const observed = paired(
      ({ set, observer }) => {
        observer.options.transformResult = () =>
          Object.defineProperties(
            {},
            {
              changes: {
                get() {
                  throw new Error('changes must remain ignored')
                },
              },
              lastInsertRowid: {
                get() {
                  throw new Error('lastInsertRowid must remain ignored')
                },
              },
            },
          )
        return set('script', key, 9)
      },
      {
        setup: (db) =>
          db.exec(
            `CREATE TRIGGER ignore_value_set BEFORE ${kind} ON user_script_values BEGIN INSERT INTO proof_audit VALUES ('attempt'); SELECT RAISE(IGNORE); END`,
          ),
      },
    )
    assert.deepEqual(observed.result, { ok: true, value: key === 'key' ? 'value' : UUID })
    assert.equal(observed.descriptors[0].changes.value, 0)
    assert.deepEqual(observed.events, [{ tables: ['scripts'], inTransaction: false }])
    assert.deepEqual(observed.afterState.values, observed.beforeState.values)
    assert.deepEqual(observed.afterState.audit, [{ message: 'attempt' }])
  }
  const disappeared = paired(({ db, set, observer }) => {
    observer.options.afterGet = () => db.exec("DELETE FROM user_script_values WHERE id='value'")
    return set('script', 'key', 9)
  })
  assert.deepEqual(disappeared.result, { ok: true, value: 'value' })
  assert.equal(disappeared.descriptors[0].changes.value, 0)
  assert.equal(disappeared.afterState.values.length, 7)
  assert.deepEqual(disappeared.events, [{ tables: ['scripts'], inTransaction: false }])
})

test('native ABORT rolls back trigger effects and preserves values without a notification', () => {
  for (const key of ['key', 'new-key']) {
    const kind = key === 'key' ? 'UPDATE' : 'INSERT'
    const observed = paired(({ set }) => set('script', key, 9), {
      setup: (db) =>
        db.exec(
          `CREATE TRIGGER abort_value_set BEFORE ${kind} ON user_script_values BEGIN INSERT INTO proof_audit VALUES ('attempt'); SELECT RAISE(ABORT,'value set refused'); END`,
        ),
    })
    expectCode(observed.result, 'SQLITE_CONSTRAINT_TRIGGER')
    assert.deepEqual(observed.afterState.audit, [])
    assert.deepEqual(observed.afterState.values, observed.beforeState.values)
    assert.deepEqual(observed.events, [])
  }
})

test('native actual outer commit coalesces topics while callback and nested rollback discard their writes', () => {
  for (const rollback of [false, true]) {
    const observed = paired(({ db, set, marks, events }) =>
      runUserScriptTransaction(() => {
        marks.push(
          set('script', 'key', 9),
          set('script', 'new-key', 10),
          db.inTransaction,
          events.length,
        )
        if (rollback) throw new Error('outer rollback')
        return 'committed'
      }),
    )
    assert.deepEqual(observed.marks, ['value', UUID, true, 0])
    assert.equal(observed.result.ok, !rollback)
    assert.deepEqual(
      observed.events,
      rollback ? [] : [{ tables: ['scripts'], inTransaction: false }],
    )
    if (rollback) assert.deepEqual(observed.afterState.values, observed.beforeState.values)
    else assert.equal(observed.afterState.values.length, 9)
  }
  const nested = paired(({ set, marks, events }) =>
    runUserScriptTransaction(() => {
      emitDataChanged(['notes'])
      const failed = attempt(() =>
        runUserScriptTransaction(() => {
          marks.push(set('script', 'key', 9), events.length)
          throw new Error('nested rollback')
        }),
      )
      marks.push(failed.ok, events.length)
      return 'outer committed'
    }),
  )
  assert.deepEqual(nested.marks, ['value', 0, false, 0])
  assert.deepEqual(nested.result, { ok: true, value: 'outer committed' })
  assert.deepEqual(nested.events, [{ tables: ['notes'], inTransaction: false }])
  assert.deepEqual(nested.afterState.values, nested.beforeState.values)
})

test('native deferred FK failure at actual COMMIT discards the previously buffered setter topic', () => {
  const observed = paired(({ db, set, marks, events }) =>
    runUserScriptTransaction(() => {
      db.pragma('defer_foreign_keys=ON')
      marks.push(set('missing-parent', 'new-key', 9), db.inTransaction, events.length)
      return 'callback returned'
    }),
  )
  assert.deepEqual(observed.marks, [UUID, true, 0])
  expectCode(observed.result, 'SQLITE_CONSTRAINT_FOREIGNKEY')
  assert.deepEqual(observed.events, [])
  assert.deepEqual(observed.afterState.values, observed.beforeState.values)
  assert.equal(observed.afterState.inTransaction, false)
})

test('native closed, reopened and replaced handles retain original lifecycle ownership', () => {
  const { db, file } = fixture()
  closeDb()
  for (const [original, candidate] of [
    [
      () => oldFindUserScriptValueIdentityRow(db, 'script', 'key'),
      () => findUserScriptValueIdentityRow(db, 'script', 'key'),
    ],
    [() => oldPrepareUpdateUserScriptValueRow(db), () => prepareUpdateUserScriptValueRow(db)],
    [() => oldPrepareInsertUserScriptValueRow(db), () => prepareInsertUserScriptValueRow(db)],
  ]) {
    const old = attempt(original)
    assert.equal(old.ok, false)
    assert.deepEqual(comparable(attempt(candidate)), comparable(old))
  }
  const old = attempt(() => api(true)('script', 'key', 9))
  assert.equal(old.ok, false)
  assert.deepEqual(comparable(attempt(() => api(false)('script', 'key', 9))), comparable(old))
  const reopened = tracked(initDbAtPath(file))
  assert.notEqual(reopened, db)
  assert.equal(setUserScriptValue('script', 'key', 9), 'value')
  assert.equal(
    reopened.prepare('SELECT value_json FROM user_script_values WHERE id=?').pluck().get('value'),
    '9',
  )
  closeDb()
  const replacement = fixture().db
  assert.notEqual(replacement, reopened)
  assert.equal(
    replacement
      .prepare('SELECT value_json FROM user_script_values WHERE id=?')
      .pluck()
      .get('value'),
    '{"keep":true}',
  )
  assert.equal(setUserScriptValue('script', 'key', 10), 'value')
  assert.equal(db.open, false)
  assert.equal(reopened.open, false)
  closeDb()
})
