import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import NativeDatabase from 'better-sqlite3'
import { eq, sql } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import * as service from '../../electron/db/repositories/site/crud'
import {
  toggleSiteRow,
  deleteCustomSiteRow,
} from '../../electron/db/repositories/site/toggle-delete'
import {
  emitDataChanged,
  subscribeDataChanges,
  withDataChangeTransaction,
} from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import { createDrizzleClient } from '../../src/main/db/client'
import { siteConfigs } from '../../src/main/db/schema'
import type { DataChangedPayload } from '../../src/shared/types/data'
import {
  oldToggleSiteRow,
  oldDeleteCustomSiteRow,
  createOldSiteMutations,
} from './site-toggle-delete-oracle'

const ROOT = path.resolve('tmp', 'site-toggle-delete-native')
const NOW = 1768443630123
const actions = ['toggle', 'delete'] as const
type Action = (typeof actions)[number]
type Methods = Pick<typeof service, 'toggleSite' | 'deleteSite'>
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Input = { id: unknown; enabled?: unknown; now?: unknown }
type DamagedColumn = 'enabled' | 'updated_at' | 'is_builtin'
let run: string
let template: string
let ordinal = 0
const handles = new Set<NativeDatabase.Database>()

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}

function fixturePath(name: string): string {
  const filename = path.resolve(run, name)
  assert.equal(path.dirname(filename), run)
  noLinks(filename)
  assert.equal(fs.realpathSync.native(path.dirname(filename)), run)
  return filename
}

function seedSite(db: NativeDatabase.Database, id: unknown, builtin: unknown = 0): void {
  db.prepare(
    `INSERT INTO site_configs
      (id,name,domains_json,home_url,enabled,is_builtin,created_at,updated_at,deleted_at)
      VALUES (?,'Synthetic','["example.test"]','https://example.test',1,?,0,1,NULL)`,
  ).run(id, builtin)
}

function fixture() {
  const filename = fixturePath(`${++ordinal}.sqlite`)
  fs.copyFileSync(template, filename, fs.constants.COPYFILE_EXCL)
  assert.equal(fs.realpathSync.native(filename), filename)
  const db = initDbAtPath(filename)
  handles.add(db)
  assert.equal(getDb(), db)
  assert.equal(db.name, filename)
  return { db, filename }
}

function attempt(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
  } catch (error) {
    return { ok: false, error }
  }
}

function errorInfo(error: unknown) {
  if (!(error instanceof Error)) return { primitive: error }
  return {
    constructor: error.constructor.name,
    name: error.name,
    code: 'code' in error ? error.code : undefined,
    message: error.message,
  }
}

function comparable(result: Outcome) {
  return result.ok ? result : { ok: false, error: errorInfo(result.error) }
}

function snapshot(db: NativeDatabase.Database) {
  const tables = db
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name",
    )
    .all()
  const columns = new Set(
    db
      .prepare<[], { name: string }>('PRAGMA table_info(site_configs)')
      .all()
      .map((row) => row.name),
  )
  const storage = ['id', 'enabled', 'is_builtin', 'created_at', 'updated_at', 'deleted_at'].filter(
    (key) => columns.has(key),
  )
  return {
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    tables: tables.map(({ name }) => ({
      name,
      rows: db.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}"`).all(),
    })),
    storage: db
      .prepare(
        `SELECT rowid,${storage.map((key) => `typeof(${key}) ${key}`).join(',')} FROM site_configs`,
      )
      .all(),
    counters: db.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    pragmas: ['foreign_keys', 'query_only', 'journal_mode', 'user_version', 'schema_version'].map(
      (key) => [key, db.pragma(key)],
    ),
    inTransaction: db.inTransaction,
    open: db.open,
  }
}

function observe(db: NativeDatabase.Database, operation: () => unknown, now: unknown) {
  const trace: string[] = []
  const bindings: unknown[][] = []
  const results: NativeDatabase.RunResult[] = []
  const queries: string[] = []
  const events: DataChangedPayload[] = []
  const restored = new Map<string, PropertyDescriptor | undefined>()
  const originalNow = Date.now
  const originalPrepare = db.prepare
  const off = subscribeDataChanges((event) => {
    trace.push('event')
    events.push(event)
  })
  for (const method of [
    'prepare',
    'exec',
    'pragma',
    'transaction',
    'close',
    'backup',
    'defaultSafeIntegers',
  ]) {
    restored.set(method, Object.getOwnPropertyDescriptor(db, method))
    if (method === 'prepare') continue
    Object.defineProperty(db, method, {
      configurable: true,
      writable: true,
      value() {
        throw new Error(`Unexpected mutation helper effect: ${method}`)
      },
    })
  }
  Date.now = new Proxy(originalNow, {
    apply() {
      trace.push('clock')
      return now
    },
  })
  db.prepare = new Proxy(originalPrepare, {
    apply(target, receiver, args: unknown[]) {
      trace.push('prepare')
      queries.push(String(args[0]))
      const statement: NativeDatabase.Statement = Reflect.apply(target, receiver, args)
      statement.run = new Proxy(statement.run, {
        apply(runStatement, statementReceiver, values: unknown[]) {
          trace.push('run')
          bindings.push(values)
          const result: NativeDatabase.RunResult = Reflect.apply(
            runStatement,
            statementReceiver,
            values,
          )
          results.push(result)
          return result
        },
      })
      return statement
    },
  })
  let result: Outcome
  try {
    result = attempt(operation)
  } finally {
    Date.now = originalNow
    for (const [key, descriptor] of restored) {
      if (descriptor) Object.defineProperty(db, key, descriptor)
      else Reflect.deleteProperty(db, key)
    }
    off()
  }
  return { result, trace, bindings, results, queries, events }
}

function methods(original: boolean): Methods {
  return original ? createOldSiteMutations({ getDb, nowMillis, emitDataChanged }) : service
}

function invoke(api: Methods, action: Action, input: Input): unknown {
  // Reflect deliberately supplies malformed diagnostics without widening the production signatures.
  return action === 'toggle'
    ? Reflect.apply(api.toggleSite, undefined, [input.id, input.enabled])
    : Reflect.apply(api.deleteSite, undefined, [input.id])
}

function invokeRaw(
  original: boolean,
  db: NativeDatabase.Database,
  action: Action,
  input: Input,
): unknown {
  return action === 'toggle'
    ? Reflect.apply(original ? oldToggleSiteRow : toggleSiteRow, undefined, [
        db,
        input.id,
        input.enabled,
        input.now,
      ])
    : Reflect.apply(original ? oldDeleteCustomSiteRow : deleteCustomSiteRow, undefined, [
        db,
        input.id,
      ])
}

function compareMutation(
  action: Action,
  input: Input,
  options: {
    raw?: boolean
    safeIntegers?: boolean
    readonly?: boolean
    damaged?: DamagedColumn
    setup?: (db: NativeDatabase.Database) => void
    check?: (db: NativeDatabase.Database) => void
  } = {},
) {
  const observations = []
  const exactErrors = []
  for (const original of [true, false]) {
    const created = fixture()
    let db = created.db
    try {
      options.setup?.(db)
      if (options.readonly) {
        assert.equal(options.raw, true)
        closeDb()
        db = new NativeDatabase(created.filename, { readonly: true, fileMustExist: true })
        handles.add(db)
        db.pragma('foreign_keys = ON')
      }
      if (options.safeIntegers) db.defaultSafeIntegers(true)
      const previous = snapshot(db)
      const observed = observe(
        db,
        () =>
          options.raw
            ? invokeRaw(original, db, action, input)
            : invoke(methods(original), action, input),
        input.now,
      )
      assert.equal(
        observed.queries.length,
        1,
        'Always prepare one actual mutation, including misses',
      )
      assert.equal(observed.bindings.length, options.damaged ? 0 : 1)
      const expected =
        action === 'toggle' ? [input.enabled ? 1 : 0, input.now, input.id] : [input.id]
      for (const bindings of observed.bindings) {
        assert.equal(bindings.length, expected.length)
        bindings.forEach((value, index) =>
          assert.ok(Object.is(value, expected[index]), 'Preserve raw binding identity/order'),
        )
      }
      const expectedEvents =
        !options.raw && observed.result.ok && observed.result.value === true
          ? [{ tables: ['sites'] }]
          : []
      assert.deepEqual(observed.events, expectedEvents)
      assert.deepEqual(observed.trace, [
        ...(!options.raw && action === 'toggle' ? ['clock'] : []),
        'prepare',
        ...(options.damaged ? [] : ['run']),
        ...expectedEvents.map(() => 'event'),
      ])
      if (options.raw && observed.result.ok) {
        assert.equal(
          observed.result.value,
          observed.results[0],
          'Return the native result object itself',
        )
        assert.equal(Object.getPrototypeOf(observed.result.value), Object.prototype)
      }
      let result = comparable(observed.result)
      if (options.damaged) {
        assert.equal(observed.result.ok, false)
        if (!observed.result.ok) {
          const error = errorInfo(observed.result.error)
          exactErrors.push(error)
          assert.ok('message' in error)
          assert.equal(error.constructor, 'SqliteError')
          assert.equal(error.code, 'SQLITE_ERROR')
          const expectedColumn =
            options.damaged === 'is_builtin' && !original
              ? 'site_configs.is_builtin'
              : options.damaged
          assert.equal(error.message, `no such column: ${expectedColumn}`)
          // This exact damaged-DDL pair alone qualifies identifier spelling; normal errors remain exact.
          if (options.damaged === 'is_builtin')
            result = { ok: false, error: { ...error, message: 'qualified missing is_builtin' } }
        }
      }
      options.check?.(db)
      const after = snapshot(db)
      if (options.readonly) assert.deepEqual(after, previous)
      observations.push({
        result,
        trace: observed.trace,
        bindings: observed.bindings,
        descriptors: observed.results.map((native) => Object.getOwnPropertyDescriptors(native)),
        events: observed.events,
        after,
      })
    } finally {
      closeDb()
      if (db.open) db.close()
    }
  }
  assert.deepEqual(observations[1], observations[0])
  if (options.damaged) console.log(`[QUALIFIED] ${options.damaged}: ${JSON.stringify(exactErrors)}`)
  return observations[1]
}

function compareServices(
  operation: (db: NativeDatabase.Database, api: Methods, marks: unknown[]) => unknown,
  setup?: (db: NativeDatabase.Database) => void,
  check?: (db: NativeDatabase.Database) => void,
) {
  const observations = []
  for (const original of [true, false]) {
    const { db } = fixture()
    const events: { tables: string[]; inTransaction: boolean }[] = []
    const marks: unknown[] = []
    const originalNow = Date.now
    const off = subscribeDataChanges((event) =>
      events.push({ ...event, inTransaction: db.inTransaction }),
    )
    try {
      setup?.(db)
      Date.now = () => NOW
      const result = attempt(() => operation(db, methods(original), marks))
      check?.(db)
      observations.push({ result: comparable(result), events, marks, after: snapshot(db) })
    } finally {
      Date.now = originalNow
      off()
      closeDb()
    }
  }
  assert.deepEqual(observations[1], observations[0])
  return observations[1]
}

before(() => {
  assert.ok(
    process.versions.electron,
    'Requires actual Electron and its installed native SQLite ABI',
  )
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(path.basename(process.cwd()), 'algo-electron')
  noLinks(ROOT)
  fs.mkdirSync(ROOT, { recursive: true })
  run = fs.mkdtempSync(path.join(ROOT, 'case-'))
  noLinks(run)
  assert.equal(fs.realpathSync.native(run), run)
  assert.equal(path.dirname(run), fs.realpathSync.native(ROOT))
  template = fixturePath('template.sqlite')
  const db = initDbAtPath(template)
  handles.add(db)
  try {
    db.exec('DELETE FROM site_configs; CREATE TABLE proof_audit (kind TEXT NOT NULL, value TEXT)')
    for (const [id, builtin] of [
      ['custom', 0],
      ['builtin', 1],
      ['other', 0],
      [null, 0],
    ] as const) {
      seedSite(db, id, builtin)
    }
    // This harmless envelope proves only SQL cascade/constraints, never vault encryption or live login.
    const envelope = JSON.stringify({
      version: 1,
      provider: 'electron-safe-storage',
      ciphertext: 'synthetic-not-a-secret',
    })
    for (const id of ['custom', 'builtin', 'other']) {
      db.prepare(
        `INSERT INTO site_credentials (id,site_id,username,secret_envelope,created_at,updated_at)
        VALUES (?,?,?,?,?,?)`,
      ).run(`cred-${id}`, id, 'synthetic', envelope, 0, 1)
    }
    console.log(
      JSON.stringify({
        electron: process.versions.electron,
        node: process.versions.node,
        modules: process.versions.modules,
        sqlite: db.prepare('SELECT sqlite_version() AS version').get(),
        run,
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
  console.log(`[EVIDENCE] Native site mutation fixtures retained without cleanup: ${run}`)
})

test('native exact three/one raw arguments and result identity/descriptors, including safe integers', () => {
  for (const action of actions) {
    for (const safeIntegers of [false, true]) {
      const observed = compareMutation(
        action,
        { id: 'custom', enabled: false, now: 0 },
        { raw: true, safeIntegers },
      )
      assert.equal(observed.result.ok, true)
      const descriptor = observed.descriptors[0].lastInsertRowid
      assert.equal(typeof descriptor.value, safeIntegers ? 'bigint' : 'number')
      assert.equal(observed.descriptors[0].changes.value, 1)
    }
  }
})

test('matched literal, whitespace, empty, NUL, Unicode and lone-surrogate IDs really mutate', () => {
  for (const id of [
    '',
    ' raw id ',
    "x' OR 1=1--",
    'a\0b',
    '\u00e9',
    'e\u0301',
    '\ud800',
    '\u{1f600}',
  ]) {
    for (const action of actions) {
      const observed = compareMutation(
        action,
        { id, enabled: false, now: NOW },
        {
          setup: (db) => seedSite(db, id),
        },
      )
      assert.deepEqual(observed.result, { ok: true, value: true })
    }
  }
})

test('same-value, missing, NULL, undefined, builtin, tombstone and malformed JSON keep native mutation behavior', () => {
  for (const action of actions) {
    for (const id of ['custom', 'missing', null, undefined, 'builtin']) {
      const observed = compareMutation(action, { id, enabled: true, now: 1 })
      assert.deepEqual(observed.result, {
        ok: true,
        value: id === 'custom' || (action === 'toggle' && id === 'builtin'),
      })
    }
    for (const deleted of [0, 99]) {
      const observed = compareMutation(
        action,
        { id: 'custom', enabled: false, now: NOW },
        {
          setup: (db) => {
            db.prepare('UPDATE site_configs SET deleted_at=?,domains_json=? WHERE id=?').run(
              deleted,
              '{malformed',
              'custom',
            )
          },
        },
      )
      assert.deepEqual(observed.result, { ok: true, value: true })
    }
  }
})

test('only stored SQL zero authorizes deletion; builtin and malformed flags still allow toggling', () => {
  for (const flag of [0, 1, 2, -1, 1.25, 'raw', Buffer.from('0')]) {
    for (const action of actions) {
      const observed = compareMutation(
        action,
        { id: 'custom', enabled: false, now: NOW },
        {
          setup: (db) => {
            db.prepare('UPDATE site_configs SET is_builtin=? WHERE id=?').run(flag, 'custom')
          },
        },
      )
      assert.deepEqual(observed.result, { ok: true, value: action === 'toggle' || flag === 0 })
    }
  }
})

test('raw instants including explicit undefined preserve storage, constraints and both SET bindings', () => {
  for (const now of [
    undefined,
    null,
    NaN,
    0,
    -1,
    1.25,
    8640000000000001,
    Number.MAX_VALUE,
    'raw-time',
    Buffer.from([0, 255]),
    9223372036854775807n,
  ]) {
    compareMutation('toggle', { id: 'custom', enabled: false, now }, { raw: true })
  }
  for (const now of [undefined, null, NaN]) {
    const observed = compareMutation(
      'toggle',
      { id: 'missing', enabled: false, now },
      { raw: true },
    )
    assert.equal(observed.result.ok, true)
    assert.equal(observed.descriptors[0].changes.value, 0)
  }
})

test('malformed binding containers and signed64 overflow reach the real native binder unchanged', () => {
  for (const id of [
    [],
    ['custom'],
    ['custom', 'other'],
    {},
    { id: 'custom' },
    { 1: 'custom' },
    true,
    9223372036854775808n,
  ]) {
    for (const action of actions)
      compareMutation(action, { id, enabled: false, now: NOW }, { raw: true })
  }
  for (const now of [[], [17], {}, { now: 17 }, 9223372036854775808n]) {
    compareMutation('toggle', { id: 'custom', enabled: false, now }, { raw: true })
  }
})

test('exact two UPDATE OF targets and physical credential cascade emit only sites', () => {
  compareMutation(
    'toggle',
    { id: 'custom', enabled: true, now: 1 },
    {
      setup(db) {
        for (const column of ['enabled', 'updated_at', 'name', 'is_builtin']) {
          db.exec(`CREATE TRIGGER proof_${column} AFTER UPDATE OF ${column} ON site_configs
          BEGIN INSERT INTO proof_audit VALUES ('${column}',NEW.id); END`)
        }
      },
      check(db) {
        assert.deepEqual(db.prepare('SELECT kind FROM proof_audit ORDER BY kind').all(), [
          { kind: 'enabled' },
          { kind: 'updated_at' },
        ])
      },
    },
  )
  compareMutation(
    'delete',
    { id: 'custom' },
    {
      setup: (db) => {
        db.exec(`CREATE TRIGGER proof_credential AFTER DELETE ON site_credentials
      BEGIN INSERT INTO proof_audit VALUES ('credential',OLD.id); END`)
      },
      check(db) {
        assert.deepEqual(db.prepare('SELECT * FROM proof_audit').all(), [
          { kind: 'credential', value: 'cred-custom' },
        ])
        assert.deepEqual(db.prepare('SELECT id FROM site_credentials ORDER BY id').all(), [
          { id: 'cred-builtin' },
          { id: 'cred-other' },
        ])
        assert.equal(
          db.prepare('SELECT COUNT(*) FROM site_configs WHERE id=?').pluck().get('custom'),
          0,
        )
      },
    },
  )
})

test('native IGNORE, FAIL and ABORT retain result, error, trigger effects and notification boundary', () => {
  for (const action of actions) {
    for (const raise of ['IGNORE', 'FAIL', 'ABORT']) {
      const observed = compareMutation(
        action,
        { id: 'custom', enabled: false, now: NOW },
        {
          setup: (db) => {
            db.exec(`CREATE TRIGGER proof_before BEFORE ${action === 'toggle' ? 'UPDATE' : 'DELETE'} ON site_configs
          BEGIN INSERT INTO proof_audit VALUES ('before','seen'); SELECT RAISE(${raise}${raise === 'IGNORE' ? '' : ", 'synthetic refusal'"}); END`)
          },
          check(db) {
            assert.equal(
              db.prepare('SELECT COUNT(*) FROM proof_audit').pluck().get(),
              raise === 'ABORT' ? 0 : 1,
            )
            assert.deepEqual(
              db.prepare('SELECT enabled,updated_at FROM site_configs WHERE id=?').get('custom'),
              { enabled: 1, updated_at: 1 },
            )
            assert.equal(
              db
                .prepare('SELECT COUNT(*) FROM site_credentials WHERE site_id=?')
                .pluck()
                .get('custom'),
              1,
            )
          },
        },
      )
      if (raise === 'IGNORE') assert.deepEqual(observed.result, { ok: true, value: false })
      else assert.equal(observed.result.ok, false)
      assert.deepEqual(observed.events, [])
    }
  }
})

test('query_only and actual readonly handles still attempt writes even when the ID is missing', () => {
  for (const action of actions) {
    for (const id of ['custom', 'missing']) {
      for (const readonly of [false, true]) {
        const observed = compareMutation(
          action,
          { id, enabled: false, now: NOW },
          readonly
            ? { raw: true, readonly: true }
            : {
                setup: (db) => {
                  db.pragma('query_only = ON')
                },
              },
        )
        assert.equal(observed.result.ok, false)
        if (!observed.result.ok) {
          assert.ok('code' in observed.result.error)
          assert.equal(observed.result.error.code, 'SQLITE_READONLY')
        }
        assert.deepEqual(observed.events, [])
      }
    }
  }
})

test('caller rollback and caught native savepoint restore mutations/cascades and publish only committed sites', () => {
  const rollback = compareServices(
    (db, api) =>
      withDataChangeTransaction(() =>
        db.transaction(() => {
          api.toggleSite('builtin', false)
          api.deleteSite('custom')
          throw new Error('outer rollback')
        })(),
      ),
    undefined,
    (db) => {
      assert.equal(
        db.prepare('SELECT enabled FROM site_configs WHERE id=?').pluck().get('builtin'),
        1,
      )
      assert.equal(
        db.prepare('SELECT COUNT(*) FROM site_credentials WHERE site_id=?').pluck().get('custom'),
        1,
      )
    },
  )
  assert.equal(rollback.result.ok, false)
  assert.deepEqual(rollback.events, [])
  const nested = compareServices(
    (db, api, marks) =>
      withDataChangeTransaction(() =>
        db.transaction(() => {
          api.toggleSite('builtin', false)
          marks.push(
            comparable(
              attempt(() =>
                withDataChangeTransaction(() =>
                  db.transaction(() => {
                    api.deleteSite('custom')
                    throw new Error('inner rollback')
                  })(),
                ),
              ),
            ),
          )
          return api.toggleSite('other', false)
        })(),
      ),
    undefined,
    (db) => {
      assert.equal(
        db.prepare('SELECT enabled FROM site_configs WHERE id=?').pluck().get('builtin'),
        0,
      )
      assert.equal(
        db.prepare('SELECT COUNT(*) FROM site_credentials WHERE site_id=?').pluck().get('custom'),
        1,
      )
    },
  )
  assert.deepEqual(nested.result, { ok: true, value: true })
  assert.deepEqual(nested.events, [{ tables: ['sites'], inTransaction: false }])
})

test('both mutations can succeed inside the callback yet fail at actual deferred-FK COMMIT without events', () => {
  for (const action of actions) {
    const observed = compareServices(
      (db, api, marks) =>
        withDataChangeTransaction(() =>
          db.transaction(() => {
            const value = invoke(api, action, { id: 'custom', enabled: false })
            marks.push({ value, inTransaction: db.inTransaction })
            return value
          })(),
        ),
      (db) => {
        db.exec(
          action === 'toggle'
            ? `CREATE TABLE proof_parent(id INTEGER PRIMARY KEY);
          CREATE TABLE proof_child(parent_id INTEGER REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED);
          CREATE TRIGGER proof_fk AFTER UPDATE ON site_configs BEGIN INSERT INTO proof_child VALUES (99); END`
            : `CREATE TABLE proof_reference(site_id TEXT REFERENCES site_configs(id) DEFERRABLE INITIALLY DEFERRED);
          INSERT INTO proof_reference VALUES ('custom')`,
        )
      },
      (db) => {
        assert.deepEqual(
          db.prepare('SELECT enabled,updated_at FROM site_configs WHERE id=?').get('custom'),
          { enabled: 1, updated_at: 1 },
        )
        assert.equal(
          db.prepare('SELECT COUNT(*) FROM site_credentials WHERE site_id=?').pluck().get('custom'),
          1,
        )
        assert.equal(db.inTransaction, false)
      },
    )
    assert.deepEqual(observed.marks, [{ value: true, inTransaction: true }])
    assert.equal(observed.result.ok, false)
    if (!observed.result.ok) {
      assert.ok('code' in observed.result.error)
      assert.equal(observed.result.error.code, 'SQLITE_CONSTRAINT_FOREIGNKEY')
    }
    assert.deepEqual(observed.events, [])
  }
})

test('partial autocommit and synchronous reentrant/throwing listeners retain original effects', () => {
  const partial = compareServices(
    (_db, api) => {
      api.toggleSite('other', false)
      return api.deleteSite('custom')
    },
    (db) => {
      db.exec(`CREATE TRIGGER proof_refusal BEFORE DELETE ON site_configs
    BEGIN SELECT RAISE(FAIL,'delete refused'); END`)
    },
    (db) => {
      assert.equal(
        db.prepare('SELECT enabled FROM site_configs WHERE id=?').pluck().get('other'),
        0,
      )
      assert.equal(
        db.prepare('SELECT COUNT(*) FROM site_configs WHERE id=?').pluck().get('custom'),
        1,
      )
    },
  )
  assert.equal(partial.result.ok, false)
  assert.deepEqual(partial.events, [{ tables: ['sites'], inTransaction: false }])
  const reentrant = compareServices((db, api, marks) => {
    let entered = false
    const offThrow = subscribeDataChanges(() => {
      throw new Error('guarded listener')
    })
    const offNested = subscribeDataChanges(() => {
      if (entered) return
      entered = true
      // Assert these observations outside the guarded callback so failures cannot be swallowed.
      marks.push(db.prepare('SELECT enabled FROM site_configs WHERE id=?').pluck().get('custom'))
      marks.push(api.deleteSite('other'))
    })
    try {
      return api.toggleSite('custom', false)
    } finally {
      offNested()
      offThrow()
    }
  })
  assert.deepEqual(reentrant.result, { ok: true, value: true })
  assert.deepEqual(reentrant.marks, [0, true])
  assert.deepEqual(reentrant.events, [
    { tables: ['sites'], inTransaction: false },
    { tables: ['sites'], inTransaction: false },
  ])
})

test('closed/replaced/reopened service handles and an explicit alternate connection are never cached', () => {
  const observations = []
  for (const original of [true, false]) {
    const first = fixture()
    const api = methods(original)
    const originalNow = Date.now
    Date.now = () => NOW
    try {
      const values = [api.toggleSite('custom', false)]
      closeDb()
      const closed = actions.map((action) =>
        comparable(
          attempt(() =>
            invokeRaw(original, first.db, action, { id: 'custom', enabled: false, now: NOW }),
          ),
        ),
      )
      const absent = comparable(attempt(() => api.deleteSite('custom')))
      const replacement = fixture()
      values.push(api.deleteSite('custom'))
      const replaced = snapshot(replacement.db)
      closeDb()
      const reopened = initDbAtPath(first.filename)
      handles.add(reopened)
      values.push(api.deleteSite('custom'))
      const alternatePath = fixturePath(`${++ordinal}-alternate.sqlite`)
      fs.copyFileSync(template, alternatePath, fs.constants.COPYFILE_EXCL)
      noLinks(alternatePath)
      assert.equal(fs.realpathSync.native(alternatePath), alternatePath)
      const alternate = new NativeDatabase(alternatePath)
      handles.add(alternate)
      try {
        alternate.pragma('foreign_keys = ON')
        const direct = invokeRaw(original, alternate, 'toggle', {
          id: 'builtin',
          enabled: false,
          now: NOW,
        })
        assert.equal(
          reopened.prepare('SELECT enabled FROM site_configs WHERE id=?').pluck().get('builtin'),
          1,
        )
        observations.push({
          values,
          closed,
          absent,
          replaced,
          reopened: snapshot(reopened),
          alternate: snapshot(alternate),
          direct,
        })
      } finally {
        alternate.close()
      }
    } finally {
      Date.now = originalNow
      closeDb()
    }
  }
  assert.deepEqual(observations[1], observations[0])
  assert.deepEqual(observations[1].values, [true, true, true])
  assert.equal(observations[1].absent.ok, false)
  for (const result of observations[1].closed) assert.equal(result.ok, false)
})

test('damaged DDL retains exact diagnostics, with only the documented qualified builtin-column spelling', () => {
  for (const damaged of ['enabled', 'updated_at', 'is_builtin'] as const) {
    compareMutation(
      damaged === 'is_builtin' ? 'delete' : 'toggle',
      { id: 'custom', enabled: false, now: NOW },
      {
        raw: true,
        damaged,
        setup(db) {
          if (damaged === 'enabled') db.exec('DROP INDEX idx_site_configs_enabled')
          db.exec(`ALTER TABLE site_configs DROP COLUMN ${damaged}`)
        },
      },
    )
  }
})

test('native negative controls reject Date encoding, reordered binds, NULL shortcuts and DTO-false deletion', () => {
  const controls = [
    {
      name: 'Date encoder',
      setup: (_db: NativeDatabase.Database) => {},
      old: (db: NativeDatabase.Database) => oldToggleSiteRow(db, 'custom', false, 1.25),
      unsafe: (db: NativeDatabase.Database) =>
        createDrizzleClient(db)
          .update(siteConfigs)
          .set({ enabled: sql`${sql.placeholder('enabled')}`, updated_at: new Date(1.25) })
          .where(eq(siteConfigs.id, sql.placeholder('id')))
          .prepare()
          .run({ enabled: 0, id: 'custom' }),
    },
    {
      name: 'binding order',
      setup: (_db: NativeDatabase.Database) => {},
      old: (db: NativeDatabase.Database) => oldToggleSiteRow(db, 'custom', false, NOW),
      unsafe: (db: NativeDatabase.Database) =>
        db
          .prepare('UPDATE site_configs SET enabled=?,updated_at=? WHERE id=?')
          .run(NOW, 0, 'custom'),
    },
    {
      name: 'NULL shortcut',
      setup: (db: NativeDatabase.Database) => {
        db.pragma('query_only = ON')
      },
      old: (db: NativeDatabase.Database) =>
        Reflect.apply(oldDeleteCustomSiteRow, undefined, [db, null]),
      unsafe: (_db: NativeDatabase.Database) => ({ changes: 0, lastInsertRowid: 0 }),
    },
    {
      name: 'DTO false is not SQL zero',
      setup: (db: NativeDatabase.Database) => {
        db.prepare('UPDATE site_configs SET is_builtin=2 WHERE id=?').run('custom')
      },
      old: (db: NativeDatabase.Database) => oldDeleteCustomSiteRow(db, 'custom'),
      unsafe: (db: NativeDatabase.Database) =>
        service.getSiteById('custom')?.isBuiltin === false
          ? db.prepare('DELETE FROM site_configs WHERE id=?').run('custom')
          : undefined,
    },
  ]
  for (const control of controls) {
    const observations = []
    for (const operation of [control.old, control.unsafe]) {
      const { db } = fixture()
      try {
        control.setup(db)
        observations.push({ result: comparable(attempt(() => operation(db))), after: snapshot(db) })
      } finally {
        closeDb()
      }
    }
    assert.notDeepEqual(observations[1], observations[0], control.name)
  }
})
