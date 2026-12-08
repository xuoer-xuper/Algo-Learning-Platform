import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import Database from 'better-sqlite3'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { runUserScriptTransaction } from '../../electron/db/repositories/userScript/mutations'
import { deleteUserScriptValueRow } from '../../electron/db/repositories/userScript/value-delete'
import { deleteUserScriptValue } from '../../electron/db/repositories/userScriptRuntimeRepository'
import { emitDataChanged, subscribeDataChanges } from '../../electron/shared/dataEvents'
import {
  createUserScriptValueDeleteOracle,
  oldDeleteUserScriptValueRow,
} from './user-script-value-delete-oracle'

const ROOT = path.resolve('tmp', 'user-script-value-delete-native')
type Delete = (scriptId: string, key: string) => boolean
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Fault = { stage: 'prepare' | 'run'; error: unknown }
const handles = new Set<Database.Database>()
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
  const file = path.resolve(run, `${++ordinal}.sqlite`)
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
            message: error.message,
            code: 'code' in error ? error.code : undefined,
          }
        : error,
  }
}
function api(original: boolean): Delete {
  return original
    ? createUserScriptValueDeleteOracle({ getDb, emitDataChanged }).deleteUserScriptValue
    : deleteUserScriptValue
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
function count(db: Database.Database, scriptId = 'script', key = 'key'): unknown {
  return db
    .prepare('SELECT COUNT(*) FROM user_script_values WHERE script_id=? AND value_key=?')
    .pluck()
    .get(scriptId, key)
}
function observe(db: Database.Database, operation: () => unknown, fault?: Fault) {
  const queries: string[] = [],
    bindings: unknown[][] = [],
    trace: string[] = []
  const results: Database.RunResult[] = []
  const originalPrepare = db.prepare
  const originalNow = Date.now
  db.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, args: unknown[]) {
      trace.push('prepare')
      queries.push(String(args[0]))
      assert.match(String(args[0]), /^\s*delete from /i)
      if (fault?.stage === 'prepare') throw fault.error
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      statement.run = new Proxy(statement.run, {
        apply(runStatement, runReceiver, values: unknown[]) {
          trace.push('run')
          bindings.push(values)
          if (fault?.stage === 'run') throw fault.error
          const result: Database.RunResult = Reflect.apply(runStatement, runReceiver, values)
          results.push(result)
          return result
        },
      })
      return statement
    },
  })
  Date.now = () => {
    throw new Error('Unexpected delete clock')
  }
  try {
    return { result: attempt(operation), trace, queries, bindings, results }
  } finally {
    db.prepare = originalPrepare
    Date.now = originalNow
  }
}

function compareDelete(
  scriptId: unknown,
  key: unknown,
  options: {
    raw?: boolean
    safeIntegers?: boolean
    readonly?: boolean
    fault?: Fault
    setup?: (db: Database.Database) => void
  } = {},
) {
  const observations = []
  for (const original of [true, false]) {
    const created = fixture()
    let db = created.db
    const events: unknown[] = []
    const off = subscribeDataChanges((event) => events.push(event))
    try {
      options.setup?.(db)
      if (options.readonly) {
        assert.equal(options.raw, true)
        closeDb()
        db = tracked(new Database(created.file, { readonly: true, fileMustExist: true }))
      }
      if (options.safeIntegers) db.defaultSafeIntegers(true)
      const beforeState = snapshot(db)
      const observed = observe(
        db,
        () =>
          options.raw
            ? Reflect.apply(
                original ? oldDeleteUserScriptValueRow : deleteUserScriptValueRow,
                undefined,
                [db, scriptId, key],
              )
            : Reflect.apply(api(original), undefined, [scriptId, key]),
        options.fault,
      )
      assert.equal(observed.queries.length, 1)
      assert.doesNotMatch(observed.queries[0], /\b(select|limit|returning)\b/i)
      assert.deepEqual(
        observed.trace,
        options.fault?.stage === 'prepare' ? ['prepare'] : ['prepare', 'run'],
      )
      for (const values of observed.bindings) {
        assert.equal(values.length, 2)
        assert.ok(Object.is(values[0], scriptId))
        assert.ok(Object.is(values[1], key))
      }
      if (options.fault) {
        assert.ok(!observed.result.ok)
        assert.equal(observed.result.error, options.fault.error)
      }
      if (options.raw && observed.result.ok) {
        assert.equal(observed.result.value, observed.results[0])
        assert.equal(Object.getPrototypeOf(observed.result.value), Object.prototype)
      }
      assert.deepEqual(
        events,
        !options.raw && observed.result.ok && observed.result.value === true
          ? [{ tables: ['scripts'] }]
          : [],
      )
      const afterState = snapshot(db)
      for (const field of ['parents', 'resources', 'permissions', 'updates', 'schema'] as const)
        assert.deepEqual(afterState[field], beforeState[field])
      if (!observed.result.ok) assert.deepEqual(afterState.values, beforeState.values)
      observations.push({
        result: comparable(observed.result),
        trace: observed.trace,
        descriptors: observed.results.map((result) => Object.getOwnPropertyDescriptors(result)),
        events,
        afterState,
      })
    } finally {
      off()
      closeDb()
      if (db.open) db.close()
    }
  }
  assert.deepEqual(observations[1], observations[0])
  return observations[1]
}

function compareServices(
  operation: (
    db: Database.Database,
    remove: Delete,
    marks: unknown[],
    events: unknown[],
  ) => unknown,
  setup?: (db: Database.Database) => void,
) {
  const observations = []
  for (const original of [true, false]) {
    const { db } = fixture()
    const events: unknown[] = [],
      marks: unknown[] = []
    const off = subscribeDataChanges((event) =>
      events.push({ ...event, inTransaction: db.inTransaction }),
    )
    try {
      setup?.(db)
      const result = attempt(() => operation(db, api(original), marks, events))
      observations.push({ result: comparable(result), events, marks, afterState: snapshot(db) })
    } finally {
      off()
      closeDb()
    }
  }
  assert.deepEqual(observations[1], observations[0])
  return observations[1]
}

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
  for (const [id, deleted] of [
    ['script', null],
    ['sibling', null],
    ['deleted', 0],
  ] as const) {
    db.prepare(
      `INSERT INTO user_scripts (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at,deleted_at) VALUES (?,?,'value-delete-native',?,'[]','',0,1,?)`,
    ).run(id, id, id, deleted)
  }
  for (const [id, scriptId, key] of [
    ['value', 'script', 'key'],
    [null, 'script', 'null-id'],
    ['', 'script', 'empty-id'],
    ['other', 'script', 'other'],
    ['sibling-value', 'sibling', 'key'],
    ['deleted-value', 'deleted', 'key'],
    ['literal', 'script', "中文😀' OR 1=1 --"],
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

test('native frozen schema deletion includes NULL/empty IDs and deleted parents while preserving neighboring rows', () => {
  for (const [scriptId, key] of [
    ['script', 'key'],
    ['script', 'null-id'],
    ['script', 'empty-id'],
    ['deleted', 'key'],
    ['script', "中文😀' OR 1=1 --"],
  ]) {
    const observed = compareServices((db, remove, marks) => {
      marks.push(remove(scriptId, key), count(db, scriptId, key), remove(scriptId, key))
      return db.prepare('SELECT script_id,value_key FROM user_script_values ORDER BY rowid').all()
    })
    assert.deepEqual(observed.marks, [true, 0, false])
    assert.deepEqual(observed.events, [{ tables: ['scripts'], inTransaction: false }])
    assert.equal(observed.afterState.values.length, 6)
  }
  const missing = compareDelete('script', 'missing')
  assert.deepEqual(missing.result, { ok: true, value: false })
  assert.equal(missing.afterState.values.length, 7)
  assert.deepEqual(compareDelete('missing', 'key').result, { ok: true, value: false })
})

test('native raw RunResult retains identity, descriptors and normal/safe-integer fields', () => {
  for (const safeIntegers of [false, true])
    for (const key of ['key', 'missing']) {
      const observed = compareDelete('script', key, { raw: true, safeIntegers })
      assert.equal(observed.result.ok, true)
      assert.equal(observed.descriptors.length, 1)
      const changes = observed.descriptors[0].changes.value
      assert.equal(changes, key === 'key' ? 1 : 0)
      assert.equal(
        typeof observed.descriptors[0].lastInsertRowid.value,
        safeIntegers ? 'bigint' : 'number',
      )
    }
})

test('diagnostic native bindings retain raw references/order and prepare/run sentinels retain identity', () => {
  for (const value of [undefined, null, Buffer.from('script'), ['script'], { key: 'key' }]) {
    compareDelete(value, 'key', { raw: true })
    compareDelete('script', value, { raw: true })
  }
  for (const stage of ['prepare', 'run'] as const)
    for (const raw of [false, true])
      compareDelete('script', 'key', { raw, fault: { stage, error: { stage } } })
})

test('native query_only and readonly handles attempt both matching and missing deletes', () => {
  for (const key of ['key', 'missing'])
    for (const readonly of [false, true]) {
      const observed = compareDelete(
        'script',
        key,
        readonly ? { raw: true, readonly } : { setup: (db) => db.pragma('query_only=ON') },
      )
      assert.ok(!observed.result.ok)
      assert.ok(
        typeof observed.result.error === 'object' &&
          observed.result.error !== null &&
          'code' in observed.result.error,
      )
      assert.equal(observed.result.error.code, 'SQLITE_READONLY')
      assert.deepEqual(observed.events, [])
      assert.equal(observed.afterState.values.length, 7)
    }
})

test('native trigger ABORT rolls back trigger effects and preserves rows without notifications', () => {
  const observed = compareDelete('script', 'key', {
    setup: (db) =>
      db.exec(
        "CREATE TRIGGER refuse_value_delete BEFORE DELETE ON user_script_values BEGIN INSERT INTO proof_audit VALUES ('attempt'); SELECT RAISE(ABORT,'value delete refused'); END",
      ),
  })
  assert.deepEqual(observed.result, {
    ok: false,
    error: {
      name: 'SqliteError',
      message: 'value delete refused',
      code: 'SQLITE_CONSTRAINT_TRIGGER',
    },
  })
  assert.deepEqual(observed.afterState.audit, [])
  assert.deepEqual(observed.events, [])
})

test('native real outer transaction commits one buffered topic and rollback restores the deleted value', () => {
  const committed = compareServices((db, remove, marks, events) =>
    runUserScriptTransaction(() => {
      marks.push(remove('script', 'key'), count(db), db.inTransaction, events.length)
      return true
    }),
  )
  assert.deepEqual(committed.marks, [true, 0, true, 0])
  assert.deepEqual(committed.events, [{ tables: ['scripts'], inTransaction: false }])
  assert.equal(committed.afterState.values.length, 6)
  const rollback = compareServices((db, remove, marks, events) =>
    runUserScriptTransaction(() => {
      marks.push(remove('script', 'key'), count(db), db.inTransaction, events.length)
      throw new Error('outer rollback')
    }),
  )
  assert.equal(rollback.result.ok, false)
  assert.deepEqual(rollback.marks, [true, 0, true, 0])
  assert.deepEqual(rollback.events, [])
  assert.equal(rollback.afterState.values.length, 7)
})

test('native failed nested delete discards scripts while a distinct outer notes topic commits', () => {
  const observed = compareServices((db, remove, marks, events) =>
    runUserScriptTransaction(() => {
      emitDataChanged(['notes'])
      const inner = attempt(() =>
        runUserScriptTransaction(() => {
          marks.push(remove('script', 'key'), count(db), events.length)
          throw new Error('nested rollback')
        }),
      )
      marks.push(inner.ok, count(db), events.length)
      return 'outer committed'
    }),
  )
  assert.deepEqual(observed.marks, [true, 0, 0, false, 1, 0])
  assert.deepEqual(observed.events, [{ tables: ['notes'], inTransaction: false }])
  assert.equal(observed.afterState.values.length, 7)
})

test('native closed/reopened/replaced handles remain owned by the connection lifecycle', () => {
  const { db, file } = fixture()
  closeDb()
  const old = observe(db, () => oldDeleteUserScriptValueRow(db, 'script', 'key'))
  const actual = observe(db, () => deleteUserScriptValueRow(db, 'script', 'key'))
  assert.equal(old.result.ok, false)
  assert.deepEqual(comparable(actual.result), comparable(old.result))
  assert.deepEqual(actual.trace, ['prepare'])
  assert.deepEqual(
    comparable(attempt(() => api(false)('script', 'key'))),
    comparable(attempt(() => api(true)('script', 'key'))),
  )
  const reopened = tracked(initDbAtPath(file))
  assert.notEqual(reopened, db)
  assert.equal(deleteUserScriptValue('script', 'key'), true)
  closeDb()
  const replacement = fixture().db
  assert.notEqual(replacement, reopened)
  assert.equal(count(replacement), 1)
  assert.equal(deleteUserScriptValue('script', 'key'), true)
  assert.equal(db.open, false)
  assert.equal(reopened.open, false)
  closeDb()
})
