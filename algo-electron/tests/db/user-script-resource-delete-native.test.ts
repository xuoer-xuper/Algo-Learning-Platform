import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import Database from 'better-sqlite3'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { runUserScriptTransaction } from '../../electron/db/repositories/userScript/mutations'
import { deleteUserScriptResourceRows } from '../../electron/db/repositories/userScript/resource-delete'
import { deleteUserScriptResources } from '../../electron/db/repositories/userScriptRuntimeRepository'
import { emitDataChanged, subscribeDataChanges } from '../../electron/shared/dataEvents'
import {
  createUserScriptResourceDeleteOracle,
  oldDeleteUserScriptResourceRows,
} from './user-script-resource-delete-oracle'

const ROOT = path.resolve('tmp', 'user-script-resource-delete-native')
type Remove = (scriptId: string) => number
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Fault = { stage: 'prepare' | 'run'; error: unknown }
type ResourceRow = Record<string, unknown> & { script_id: string; resource_key: string }
type DeleteOptions = {
  raw?: boolean
  safeIntegers?: boolean
  readonly?: boolean
  fault?: Fault
  setup?: (db: Database.Database) => void
}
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
function api(original: boolean): Remove {
  return original
    ? createUserScriptResourceDeleteOracle({ getDb, emitDataChanged }).deleteUserScriptResources
    : deleteUserScriptResources
}
function snapshot(db: Database.Database) {
  return {
    values: db.prepare('SELECT * FROM user_script_values ORDER BY rowid').all(),
    parents: db.prepare('SELECT * FROM user_scripts ORDER BY rowid').all(),
    resources: db
      .prepare<[], ResourceRow>('SELECT * FROM user_script_resources ORDER BY rowid')
      .all(),
    permissions: db.prepare('SELECT * FROM user_script_host_permissions ORDER BY rowid').all(),
    updates: db.prepare('SELECT * FROM user_script_update_state ORDER BY rowid').all(),
    audit: db.prepare('SELECT * FROM proof_audit ORDER BY rowid').all(),
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    counters: db.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    inTransaction: db.inTransaction,
  }
}
function count(db: Database.Database, scriptId = 'script'): unknown {
  return db
    .prepare('SELECT COUNT(*) FROM user_script_resources WHERE script_id=?')
    .pluck()
    .get(scriptId)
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

function compareDelete(scriptId: unknown, options: DeleteOptions = {}) {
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
                original ? oldDeleteUserScriptResourceRows : deleteUserScriptResourceRows,
                undefined,
                [db, scriptId],
              )
            : Reflect.apply(api(original), undefined, [scriptId]),
        options.fault,
      )
      assert.equal(observed.queries.length, 1)
      assert.doesNotMatch(observed.queries[0], /\b(select|limit|returning)\b/i)
      assert.deepEqual(
        observed.trace,
        options.fault?.stage === 'prepare' ? ['prepare'] : ['prepare', 'run'],
      )
      for (const values of observed.bindings) {
        assert.equal(values.length, 1)
        assert.ok(Object.is(values[0], scriptId))
      }
      if (options.fault) {
        assert.ok(!observed.result.ok)
        assert.equal(observed.result.error, options.fault.error)
      }
      if (options.raw && observed.result.ok) {
        assert.equal(observed.result.value, observed.results[0])
        assert.equal(Object.getPrototypeOf(observed.result.value), Object.prototype)
      }
      const removed =
        !options.raw &&
        observed.result.ok &&
        typeof observed.result.value === 'number' &&
        observed.result.value > 0
      assert.deepEqual(events, removed ? [{ tables: ['scripts'] }] : [])
      const afterState = snapshot(db)
      for (const field of ['values', 'parents', 'permissions', 'updates', 'schema'] as const)
        assert.deepEqual(afterState[field], beforeState[field])
      if (!observed.result.ok) assert.deepEqual(afterState.resources, beforeState.resources)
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
    remove: Remove,
    marks: unknown[],
    events: unknown[],
  ) => unknown,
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
      `INSERT INTO user_scripts (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at,deleted_at) VALUES (?,?,'resource-delete-native',?,'[]','',0,1,?)`,
    ).run(id, id, id, deleted)
  }
  for (const [id, scriptId, kind, key, order, content, encoding] of [
    ['require-row', 'script', 'require', 'lib', 0, Buffer.from('void 0'), 'utf8'],
    [null, 'script', 'resource', 'null-id', 0, Buffer.from([0, 255, 13, 10]), 'binary'],
    ['', 'script', 'resource', 'empty-id', 1, Buffer.from([0, 255, 13, 10]), 'binary'],
    ['binary-row', 'script', 'resource', 'binary', 2, Buffer.alloc(64 * 1024, 7), 'binary'],
    ['no-content', 'script', 'resource', 'no-content', 3, null, 'binary'],
    ['sibling-resource', 'sibling', 'resource', 'key', 0, Buffer.from('sibling'), 'binary'],
    ['deleted-resource', 'deleted', 'require', 'lib', 0, Buffer.from('deleted'), 'utf8'],
  ] as const)
    db.prepare(
      `INSERT INTO user_script_resources
       (id,script_id,resource_kind,resource_key,declaration_order,source_url,
        content_blob,content_encoding,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,0,1)`,
    ).run(
      id,
      scriptId,
      kind,
      key,
      order,
      `https://example.invalid/${kind}/${key}`,
      content,
      encoding,
    )
  db.exec(`INSERT INTO user_script_values (id,script_id,value_key,value_json,created_at,updated_at) VALUES ('value','script','key','{"keep":true}',0,1);
    INSERT INTO user_script_host_permissions VALUES ('permission','script','example.com',0,NULL,NULL);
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

test('native frozen schema deletion covers both kinds, NULL/empty IDs and deleted parents while preserving neighboring rows', () => {
  for (const [scriptId, removed, left] of [
    ['script', 5, 2],
    ['deleted', 1, 6],
    ["中文😀' OR 1=1 --", 0, 7],
  ] as const) {
    const observed = compareServices((db, remove, marks) => {
      marks.push(remove(scriptId), count(db, scriptId), remove(scriptId))
      return db
        .prepare(
          'SELECT script_id,resource_kind,resource_key FROM user_script_resources ORDER BY rowid',
        )
        .all()
    })
    assert.deepEqual(observed.marks, [removed, 0, 0])
    assert.deepEqual(
      observed.events,
      removed ? [{ tables: ['scripts'], inTransaction: false }] : [],
    )
    assert.equal(observed.afterState.resources.length, left)
  }
  const missing = compareDelete('missing')
  assert.deepEqual(missing.result, { ok: true, value: 0 })
  assert.equal(missing.afterState.resources.length, 7)
  assert.deepEqual(compareDelete('').result, { ok: true, value: 0 })
})

test('native raw RunResult retains identity, descriptors and normal/safe-integer fields', () => {
  for (const safeIntegers of [false, true])
    for (const scriptId of ['script', 'missing']) {
      const observed = compareDelete(scriptId, { raw: true, safeIntegers })
      assert.equal(observed.result.ok, true)
      assert.equal(observed.descriptors.length, 1)
      assert.equal(observed.descriptors[0].changes.value, scriptId === 'script' ? 5 : 0)
      assert.equal(
        typeof observed.descriptors[0].lastInsertRowid.value,
        safeIntegers ? 'bigint' : 'number',
      )
    }
})

test('diagnostic native bindings retain raw references/order and prepare/run sentinels retain identity', () => {
  for (const value of [undefined, null, Buffer.from('script'), ['script'], { id: 'script' }]) {
    compareDelete(value, { raw: true })
  }
  for (const stage of ['prepare', 'run'] as const)
    for (const raw of [false, true])
      compareDelete('script', { raw, fault: { stage, error: { stage } } })
})

test('native query_only and readonly handles attempt both matching and missing deletes', () => {
  for (const scriptId of ['script', 'missing'])
    for (const readonly of [false, true]) {
      const observed = compareDelete(
        scriptId,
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
      assert.equal(observed.afterState.resources.length, 7)
    }
})

test('native trigger ABORT rolls back trigger effects while IGNORE skips only the matching rows', () => {
  const aborted = compareDelete('script', {
    setup: (db) =>
      db.exec(
        "CREATE TRIGGER refuse_resource_delete BEFORE DELETE ON user_script_resources BEGIN INSERT INTO proof_audit VALUES ('attempt'); SELECT RAISE(ABORT,'resource delete refused'); END",
      ),
  })
  assert.deepEqual(aborted.result, {
    ok: false,
    error: {
      name: 'SqliteError',
      message: 'resource delete refused',
      code: 'SQLITE_CONSTRAINT_TRIGGER',
    },
  })
  assert.deepEqual(aborted.afterState.audit, [])
  assert.equal(aborted.afterState.resources.length, 7)
  assert.deepEqual(aborted.events, [])
  const ignored = compareDelete('script', {
    setup: (db) =>
      db.exec(
        "CREATE TRIGGER keep_require BEFORE DELETE ON user_script_resources WHEN OLD.resource_kind='require' BEGIN SELECT RAISE(IGNORE); END",
      ),
  })
  assert.deepEqual(ignored.result, { ok: true, value: 4 })
  assert.deepEqual(
    ignored.afterState.resources.map((row) => [row.script_id, row.resource_key]).sort(),
    [
      ['deleted', 'lib'],
      ['script', 'lib'],
      ['sibling', 'key'],
    ],
  )
  assert.deepEqual(ignored.events, [{ tables: ['scripts'] }])
})

test('native real outer transaction commits one buffered topic and rollback restores the deleted resources', () => {
  const committed = compareServices((db, remove, marks, events) =>
    runUserScriptTransaction(() => {
      marks.push(remove('script'), count(db), db.inTransaction, events.length)
      return true
    }),
  )
  assert.deepEqual(committed.marks, [5, 0, true, 0])
  assert.deepEqual(committed.events, [{ tables: ['scripts'], inTransaction: false }])
  assert.equal(committed.afterState.resources.length, 2)
  const rollback = compareServices((db, remove, marks, events) =>
    runUserScriptTransaction(() => {
      marks.push(remove('script'), count(db), db.inTransaction, events.length)
      throw new Error('outer rollback')
    }),
  )
  assert.equal(rollback.result.ok, false)
  assert.deepEqual(rollback.marks, [5, 0, true, 0])
  assert.deepEqual(rollback.events, [])
  assert.equal(rollback.afterState.resources.length, 7)
})

test('native failed nested delete discards scripts while a distinct outer notes topic commits', () => {
  const observed = compareServices((db, remove, marks, events) =>
    runUserScriptTransaction(() => {
      emitDataChanged(['notes'])
      const inner = attempt(() =>
        runUserScriptTransaction(() => {
          marks.push(remove('script'), count(db), events.length)
          throw new Error('nested rollback')
        }),
      )
      marks.push(inner.ok, count(db), events.length)
      return 'outer committed'
    }),
  )
  assert.deepEqual(observed.marks, [5, 0, 0, false, 5, 0])
  assert.deepEqual(observed.events, [{ tables: ['notes'], inTransaction: false }])
  assert.equal(observed.afterState.resources.length, 7)
})

test('native closed/reopened/replaced handles remain owned by the connection lifecycle', () => {
  const { db, file } = fixture()
  closeDb()
  const old = observe(db, () => oldDeleteUserScriptResourceRows(db, 'script'))
  const actual = observe(db, () => deleteUserScriptResourceRows(db, 'script'))
  assert.equal(old.result.ok, false)
  assert.deepEqual(comparable(actual.result), comparable(old.result))
  assert.deepEqual(actual.trace, ['prepare'])
  assert.deepEqual(
    comparable(attempt(() => api(false)('script'))),
    comparable(attempt(() => api(true)('script'))),
  )
  const reopened = tracked(initDbAtPath(file))
  assert.notEqual(reopened, db)
  assert.equal(deleteUserScriptResources('script'), 5)
  closeDb()
  const replacement = fixture().db
  assert.notEqual(replacement, reopened)
  assert.equal(count(replacement), 5)
  assert.equal(deleteUserScriptResources('script'), 5)
  assert.equal(db.open, false)
  assert.equal(reopened.open, false)
  closeDb()
})
