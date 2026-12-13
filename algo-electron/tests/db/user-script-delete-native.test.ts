import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import Database from 'better-sqlite3'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  deleteScript,
  runUserScriptTransaction,
} from '../../electron/db/repositories/userScript/mutations'
import { deleteUserScriptRow } from '../../electron/db/repositories/userScript/delete'
import { emitDataChanged, subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createUserScriptDeleteOracle, oldDeleteUserScriptRow } from './user-script-delete-oracle'
import { insert, snapshot } from './user-script-list-fixture'

const root = path.resolve('tmp', 'user-script-delete-native')
const childTables = [
  'user_script_values',
  'user_script_resources',
  'user_script_host_permissions',
  'user_script_update_state',
] as const
type Delete = (id: string) => boolean
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
let run: string
let template: string
let ordinal = 0
const handles = new Set<Database.Database>()

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}

function filename(name: string): string {
  const result = path.resolve(run, name)
  assert.equal(path.dirname(result), run)
  noLinks(result)
  assert.equal(fs.realpathSync.native(path.dirname(result)), run)
  return result
}

function fixture() {
  closeDb()
  const file = filename(`${++ordinal}.sqlite`)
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

function api(original: boolean): Delete {
  return original
    ? createUserScriptDeleteOracle({ getDb, emitDataChanged }).deleteScript
    : deleteScript
}

function childCounts(db: Database.Database, id: string): unknown[] {
  return childTables.map((table) =>
    db.prepare(`SELECT COUNT(*) FROM ${table} WHERE script_id=?`).pluck().get(id),
  )
}

function parentCount(db: Database.Database, id: string): unknown {
  return db.prepare('SELECT COUNT(*) FROM user_scripts WHERE id=?').pluck().get(id)
}

function observe(db: Database.Database, operation: () => unknown) {
  const queries: string[] = [],
    bindings: unknown[][] = [],
    trace: string[] = []
  const results: Database.RunResult[] = []
  const originalPrepare = db.prepare
  db.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, args: unknown[]) {
      trace.push('prepare')
      queries.push(String(args[0]))
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      statement.run = new Proxy(statement.run, {
        apply(targetRun, runReceiver, values: unknown[]) {
          trace.push('run')
          bindings.push(values)
          const result: Database.RunResult = Reflect.apply(targetRun, runReceiver, values)
          results.push(result)
          return result
        },
      })
      return statement
    },
  })
  try {
    return { outcome: attempt(operation), trace, queries, bindings, results }
  } finally {
    db.prepare = originalPrepare
  }
}

function compareDelete(
  id: unknown,
  options: {
    raw?: boolean
    safeIntegers?: boolean
    readonly?: boolean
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
        db = new Database(created.file, { readonly: true, fileMustExist: true })
        handles.add(db)
        db.pragma('foreign_keys=ON')
      }
      if (options.safeIntegers) db.defaultSafeIntegers(true)
      const beforeState = snapshot(db)
      const observed = observe(db, () =>
        options.raw
          ? Reflect.apply(original ? oldDeleteUserScriptRow : deleteUserScriptRow, undefined, [
              db,
              id,
            ])
          : Reflect.apply(api(original), undefined, [id]),
      )
      assert.deepEqual(observed.trace, ['prepare', 'run'])
      assert.equal(observed.queries.length, 1)
      assert.equal(observed.bindings.length, 1)
      assert.equal(observed.bindings[0].length, 1)
      assert.ok(Object.is(observed.bindings[0][0], id))
      if (options.raw && observed.outcome.ok) {
        assert.equal(observed.outcome.value, observed.results[0])
        assert.equal(Object.getPrototypeOf(observed.outcome.value), Object.prototype)
      }
      assert.deepEqual(
        events,
        !options.raw && observed.outcome.ok && observed.outcome.value === true
          ? [{ tables: ['scripts'] }]
          : [],
      )
      const afterState = snapshot(db)
      if (options.readonly) assert.deepEqual(afterState, beforeState)
      observations.push({
        outcome: comparable(observed.outcome),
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
  operation: (db: Database.Database, remove: Delete, marks: unknown[]) => unknown,
  setup?: (db: Database.Database) => void,
  check?: (db: Database.Database) => void,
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
      const result = attempt(() => operation(db, api(original), marks))
      check?.(db)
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
  assert.ok(process.versions.electron, 'Requires installed Electron/native SQLite ABI')
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(path.basename(process.cwd()), 'algo-electron')
  noLinks(root)
  fs.mkdirSync(root, { recursive: true })
  run = fs.mkdtempSync(path.join(root, 'case-'))
  noLinks(run)
  assert.equal(fs.realpathSync.native(run), run)
  assert.equal(path.dirname(run), fs.realpathSync.native(root))
  template = filename('template.sqlite')
  const db = initDbAtPath(template)
  handles.add(db)
  try {
    db.exec('CREATE TABLE proof_audit (sequence INTEGER PRIMARY KEY, kind TEXT, target TEXT)')
    for (const id of ['script', 'other', 'tombstone']) {
      insert(db, { id, identity_name: id, deleted_at: id === 'tombstone' ? 0 : null })
      db.prepare(
        'INSERT INTO user_script_values(id,script_id,value_key,value_json,created_at,updated_at) VALUES (?,?,?, ?,0,1)',
      ).run(`value-${id}`, id, 'key', '{"saved":true}')
      db.prepare(
        "INSERT INTO user_script_resources(id,script_id,resource_kind,resource_key,declaration_order,source_url,content_blob,created_at,updated_at) VALUES (?,?,'resource','asset',0,'https://example.test/asset',?,0,1)",
      ).run(`resource-${id}`, id, Buffer.from([0, 1, 255]))
      db.prepare(
        "INSERT INTO user_script_host_permissions(id,script_id,host_pattern,granted_at) VALUES (?,?,'example.test',0)",
      ).run(`permission-${id}`, id)
      db.prepare('INSERT INTO user_script_update_state(script_id,updated_at) VALUES (?,1)').run(id)
    }
    insert(db, { id: null, identity_name: 'anonymous' })
    db.exec('INSERT INTO user_script_update_state(script_id,updated_at) VALUES (NULL,0)')
    console.log(
      JSON.stringify({
        run,
        electron: process.versions.electron,
        node: process.versions.node,
        modules: process.versions.modules,
        sqlite: db.prepare('SELECT sqlite_version() AS version').get(),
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
  console.log(`[EVIDENCE] Native script-delete fresh fixtures retained: ${run}`)
})

test('native helper returns the exact one-bind result and safe-integer fields', () => {
  for (const safeIntegers of [false, true]) {
    const observed = compareDelete('script', { raw: true, safeIntegers })
    assert.equal(observed.outcome.ok, true)
    assert.equal(observed.descriptors[0].changes.value, 1)
    assert.equal(
      typeof observed.descriptors[0].lastInsertRowid.value,
      safeIntegers ? 'bigint' : 'number',
    )
  }
  for (const id of ['', ' ', "quote'_%\\", '中文😀', 'with\0nul', 'high\ud800']) {
    const observed = compareDelete(id, {
      raw: true,
      setup: (db) => {
        insert(db, { id, identity_name: 'literal' })
      },
    })
    assert.equal(observed.descriptors[0].changes.value, 1)
  }
  for (const id of [
    null,
    undefined,
    ['script'],
    ['script', 'extra'],
    { id: 'script' },
    Buffer.from('script'),
  ])
    compareDelete(id, { raw: true })
})

test('native physical deletion cascades all four child kinds, retaining unrelated and null rows', () => {
  for (const id of ['script', 'tombstone']) {
    const observed = compareServices(
      (db, remove, marks) => {
        const first = remove(id)
        marks.push(first, remove(id), remove('missing'), parentCount(db, id), childCounts(db, id))
        return first
      },
      undefined,
      (db) => {
        assert.equal(parentCount(db, id), 0)
        assert.deepEqual(childCounts(db, id), [0, 0, 0, 0])
        assert.equal(parentCount(db, 'other'), 1)
        assert.deepEqual(childCounts(db, 'other'), [1, 1, 1, 1])
        assert.equal(
          db.prepare('SELECT COUNT(*) FROM user_scripts WHERE id IS NULL').pluck().get(),
          1,
        )
        assert.equal(
          db
            .prepare('SELECT COUNT(*) FROM user_script_update_state WHERE script_id IS NULL')
            .pluck()
            .get(),
          1,
        )
      },
    )
    assert.deepEqual(observed.marks, [true, false, false, 0, [0, 0, 0, 0]])
    assert.deepEqual(observed.events, [{ tables: ['scripts'], inTransaction: false }])
  }
})

test('native foreign-keys-off leaves orphans rather than adding application cascades', () => {
  const observed = compareServices(
    (_db, remove) => remove('script'),
    (db) => db.pragma('foreign_keys=OFF'),
    (db) => {
      assert.equal(parentCount(db, 'script'), 0)
      assert.deepEqual(childCounts(db, 'script'), [1, 1, 1, 1])
    },
  )
  assert.deepEqual(observed.result, { ok: true, value: true })
})

test('native parent and child audits expose cascade ordering while parent changes remains one', () => {
  const observed = compareServices(
    (db, remove, marks) => {
      const off = subscribeDataChanges(() =>
        marks.push({
          parent: parentCount(db, 'script'),
          children: childCounts(db, 'script'),
          audit: db.prepare('SELECT kind FROM proof_audit ORDER BY sequence').all(),
        }),
      )
      try {
        return remove('script')
      } finally {
        off()
      }
    },
    (db) => {
      db.exec(
        "CREATE TRIGGER proof_before BEFORE DELETE ON user_scripts BEGIN INSERT INTO proof_audit(kind,target) VALUES ('before',OLD.id); END; CREATE TRIGGER proof_after AFTER DELETE ON user_scripts BEGIN INSERT INTO proof_audit(kind,target) VALUES ('after',OLD.id); END",
      )
      for (const [index, table] of childTables.entries())
        db.exec(
          `CREATE TRIGGER proof_child_${index} AFTER DELETE ON ${table} BEGIN INSERT INTO proof_audit(kind,target) VALUES ('${table}',OLD.script_id); END`,
        )
    },
    (db) => {
      const rows = db
        .prepare<[], { kind: string }>('SELECT kind FROM proof_audit ORDER BY sequence')
        .all()
      assert.equal(rows[0].kind, 'before')
      assert.equal(rows.at(-1)?.kind, 'after')
      assert.deepEqual(
        rows
          .slice(1, -1)
          .map(({ kind }) => kind)
          .sort(),
        [...childTables].sort(),
      )
      assert.equal(db.prepare('SELECT changes()').pluck().get(), 1)
    },
  )
  assert.deepEqual(observed.result, { ok: true, value: true })
  assert.equal(observed.marks.length, 1)
  assert.deepEqual(observed.events, [{ tables: ['scripts'], inTransaction: false }])
})

test('native IGNORE/FAIL/ABORT retain distinct prior trigger effects and no scripts notification', () => {
  for (const mode of ['IGNORE', 'FAIL', 'ABORT']) {
    const observed = compareServices(
      (_db, remove) => remove('script'),
      (db) => {
        db.exec(
          `CREATE TRIGGER proof_refusal BEFORE DELETE ON user_scripts WHEN OLD.id='script' BEGIN INSERT INTO proof_audit(kind,target) VALUES ('attempt',OLD.id); SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'delete refused'"}); END`,
        )
      },
      (db) => {
        assert.equal(parentCount(db, 'script'), 1)
        assert.deepEqual(childCounts(db, 'script'), [1, 1, 1, 1])
        assert.equal(
          db.prepare('SELECT COUNT(*) FROM proof_audit').pluck().get(),
          mode === 'ABORT' ? 0 : 1,
        )
      },
    )
    assert.deepEqual(observed.events, [])
    if (mode === 'IGNORE') assert.deepEqual(observed.result, { ok: true, value: false })
    else assert.equal(observed.result.ok, false)
  }
})

test('native child-trigger and immediate foreign-key refusal roll back parent and cascade effects', () => {
  for (const failure of ['child', 'foreign-key']) {
    const observed = compareServices(
      (_db, remove) => remove('script'),
      (db) => {
        db.exec(
          failure === 'child'
            ? "CREATE TRIGGER proof_child_refusal BEFORE DELETE ON user_script_values BEGIN INSERT INTO proof_audit(kind,target) VALUES ('child',OLD.script_id); SELECT RAISE(ABORT,'child refused'); END"
            : "CREATE TABLE proof_reference(script_id TEXT REFERENCES user_scripts(id)); INSERT INTO proof_reference VALUES ('script')",
        )
      },
      (db) => {
        assert.equal(parentCount(db, 'script'), 1)
        assert.deepEqual(childCounts(db, 'script'), [1, 1, 1, 1])
        assert.equal(db.prepare('SELECT COUNT(*) FROM proof_audit').pluck().get(), 0)
      },
    )
    assert.equal(observed.result.ok, false)
    assert.deepEqual(observed.events, [])
  }
})

test('native query_only and actual readonly handles attempt writes on matched and missing IDs', () => {
  for (const id of ['script', 'missing'])
    for (const readonly of [false, true]) {
      const observed = compareDelete(
        id,
        readonly ? { raw: true, readonly } : { setup: (db) => db.pragma('query_only=ON') },
      )
      assert.equal(observed.outcome.ok, false)
      if (!observed.outcome.ok) {
        assert.ok('code' in observed.outcome.error)
        assert.equal(observed.outcome.error.code, 'SQLITE_READONLY')
      }
      assert.deepEqual(observed.events, [])
    }
})

test('native outer rollback and successful nested commit preserve cascade state and commit-only topics', () => {
  const rollback = compareServices(
    (_db, remove) =>
      runUserScriptTransaction(() => {
        remove('script')
        throw new Error('outer rollback')
      }),
    undefined,
    (db) => {
      assert.equal(parentCount(db, 'script'), 1)
      assert.deepEqual(childCounts(db, 'script'), [1, 1, 1, 1])
    },
  )
  assert.equal(rollback.result.ok, false)
  assert.deepEqual(rollback.events, [])
  const committed = compareServices(
    (db, remove, marks) =>
      runUserScriptTransaction(() => {
        marks.push(db.inTransaction, remove('script'))
        marks.push(runUserScriptTransaction(() => remove('other')))
        return true
      }),
    undefined,
    (db) => {
      assert.equal(parentCount(db, 'script'), 0)
      assert.equal(parentCount(db, 'other'), 0)
    },
  )
  assert.deepEqual(committed.marks, [true, true, true])
  assert.deepEqual(committed.events, [{ tables: ['scripts'], inTransaction: false }])
})

test('native caught failed nested scope emits no scripts topic when the outer transaction only reads', () => {
  const observed = compareServices(
    (db, remove, marks) =>
      runUserScriptTransaction(() => {
        const inner = attempt(() =>
          runUserScriptTransaction(() => {
            marks.push(remove('script'), db.inTransaction)
            throw new Error('nested rollback')
          }),
        )
        marks.push(comparable(inner), parentCount(db, 'script'), childCounts(db, 'script'))
        return 'outer committed without a script write'
      }),
    undefined,
    (db) => {
      assert.equal(db.inTransaction, false)
      assert.equal(parentCount(db, 'script'), 1)
      assert.deepEqual(childCounts(db, 'script'), [1, 1, 1, 1])
    },
  )
  assert.equal(observed.result.ok, true)
  assert.deepEqual(observed.marks.slice(0, 2), [true, true])
  assert.deepEqual(observed.events, [])
})

test('native delete returns true inside callback before actual deferred-FK COMMIT fails and restores all rows', () => {
  const observed = compareServices(
    (db, remove, marks) =>
      runUserScriptTransaction(() => {
        const result = remove('script')
        marks.push({
          result,
          callbackFinished: true,
          inTransaction: db.inTransaction,
          parent: parentCount(db, 'script'),
          children: childCounts(db, 'script'),
        })
        return result
      }),
    (db) =>
      db.exec(
        "CREATE TABLE proof_reference(script_id TEXT REFERENCES user_scripts(id) DEFERRABLE INITIALLY DEFERRED); INSERT INTO proof_reference VALUES ('script')",
      ),
    (db) => {
      assert.equal(db.inTransaction, false)
      assert.equal(parentCount(db, 'script'), 1)
      assert.deepEqual(childCounts(db, 'script'), [1, 1, 1, 1])
    },
  )
  assert.deepEqual(observed.marks, [
    {
      result: true,
      callbackFinished: true,
      inTransaction: true,
      parent: 0,
      children: [0, 0, 0, 0],
    },
  ])
  assert.equal(observed.result.ok, false)
  if (!observed.result.ok) {
    assert.ok('code' in observed.result.error)
    assert.equal(observed.result.error.code, 'SQLITE_CONSTRAINT_FOREIGNKEY')
  }
  assert.deepEqual(observed.events, [])
})

test('native partial autocommit and reentrant or throwing listeners keep committed effects', () => {
  const partial = compareServices(
    (_db, remove) => {
      remove('other')
      return remove('script')
    },
    (db) =>
      db.exec(
        "CREATE TRIGGER proof_fail BEFORE DELETE ON user_scripts WHEN OLD.id='script' BEGIN SELECT RAISE(FAIL,'later failure'); END",
      ),
    (db) => {
      assert.equal(parentCount(db, 'other'), 0)
      assert.equal(parentCount(db, 'script'), 1)
    },
  )
  assert.equal(partial.result.ok, false)
  assert.deepEqual(partial.events, [{ tables: ['scripts'], inTransaction: false }])
  const reentrant = compareServices((db, remove, marks) => {
    let entered = false
    const offThrow = subscribeDataChanges(() => {
      throw new Error('guarded subscriber')
    })
    const offNested = subscribeDataChanges(() => {
      if (entered) return
      entered = true
      marks.push(parentCount(db, 'script'), childCounts(db, 'script'), remove('other'))
    })
    try {
      return remove('script')
    } finally {
      offNested()
      offThrow()
    }
  })
  assert.deepEqual(reentrant.result, { ok: true, value: true })
  assert.deepEqual(reentrant.marks, [0, [0, 0, 0, 0], true])
  assert.deepEqual(reentrant.events, [
    { tables: ['scripts'], inTransaction: false },
    { tables: ['scripts'], inTransaction: false },
  ])
})

test('native closed helper handles and replacement repository handles retain lifecycle ownership', () => {
  const errors = []
  for (const original of [true, false]) {
    const first = fixture()
    const remove = api(original)
    closeDb()
    const stale = observe(first.db, () =>
      (original ? oldDeleteUserScriptRow : deleteUserScriptRow)(first.db, 'script'),
    )
    assert.deepEqual(stale.trace, ['prepare'])
    assert.equal(stale.outcome.ok, false)
    const unavailable = attempt(() => remove('script'))
    assert.equal(unavailable.ok, false)
    const replacement = fixture()
    assert.equal(getDb(), replacement.db)
    assert.equal(remove('script'), true)
    assert.equal(parentCount(replacement.db, 'script'), 0)
    closeDb()
    // Both files were freshly created in this run; no historical/user fixture is reopened.
    const reopened = initDbAtPath(first.file)
    handles.add(reopened)
    assert.equal(parentCount(reopened, 'script'), 1)
    assert.equal(remove('script'), true)
    errors.push({
      stale: comparable(stale.outcome),
      unavailable: comparable(unavailable),
      afterState: snapshot(reopened),
    })
    closeDb()
  }
  assert.deepEqual(errors[1], errors[0])
})
