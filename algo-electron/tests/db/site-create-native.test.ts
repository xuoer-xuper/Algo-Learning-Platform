import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import NativeDatabase from 'better-sqlite3'
import { sql } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { createSite, getSiteById, updateSite } from '../../electron/db/repositories/site/crud'
import { confirmImportSites } from '../../electron/db/repositories/site/importExport'
import { prepareCreateSiteInsert } from '../../electron/db/repositories/site/create'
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
  oldPrepareCreateSiteInsert,
  createOldSiteService,
  createOriginalImportCaller,
  type OriginalCreateValues,
} from './site-create-oracle'

const ROOT = path.resolve('tmp', 'site-create-native')
const NOW = 1768443630123
const UUID = '00000000-0000-4000-8000-000000000001'
const COLUMNS = [
  'id',
  'name',
  'domains_json',
  'home_url',
  'enabled',
  'problem_url_patterns_json',
  'submit_url_patterns_json',
  'cookie_policy',
  'adapter',
  'is_builtin',
  'created_at',
  'updated_at',
  'deleted_at',
  'login_url_patterns_json',
  'login_username_selectors_json',
  'login_password_selectors_json',
] as const
const OPTIONAL = [
  'problemUrlPatterns',
  'submitUrlPatterns',
  'loginUrlPatterns',
  'loginUsernameSelectors',
  'loginPasswordSelectors',
] as const
type RawValues = Record<keyof OriginalCreateValues, unknown>
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Scenario = {
  db: NativeDatabase.Database
  filename: string
  original: boolean
  prepare: typeof prepareCreateSiteInsert
  create: typeof createSite
  trace: string[]
  events: (DataChangedPayload & { inTransaction: boolean })[]
  observer: ReturnType<typeof observe>
}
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

function contained(name: string): string {
  const filename = path.resolve(run, name)
  assert.equal(path.dirname(filename), run)
  noLinks(filename)
  assert.equal(fs.realpathSync.native(path.dirname(filename)), run)
  return filename
}

function fixture() {
  const filename = contained(`${++ordinal}.sqlite`)
  fs.copyFileSync(template, filename, fs.constants.COPYFILE_EXCL)
  assert.equal(fs.realpathSync.native(filename), filename)
  const db = initDbAtPath(filename)
  handles.add(db)
  assert.equal(getDb(), db)
  assert.equal(db.name, filename)
  return { db, filename }
}

function values(patch: Partial<RawValues> = {}): RawValues {
  return {
    id: 'site',
    name: 'Synthetic',
    domainsJson: '["example.test"]',
    homeUrl: 'https://example.test',
    enabled: 1,
    problemUrlPatternsJson: '["/problem"]',
    submitUrlPatternsJson: '["/submit"]',
    loginUrlPatternsJson: '["/login"]',
    loginUsernameSelectorsJson: '["#username"]',
    loginPasswordSelectorsJson: '["#password"]',
    cookiePolicy: 'session-only',
    adapter: 'synthetic',
    now: NOW,
    ...patch,
  }
}

function draft(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'site',
    name: 'Synthetic',
    domains: ['example.test'],
    homeUrl: 'https://example.test',
    enabled: true,
    problemUrlPatterns: ['/problem'],
    submitUrlPatterns: ['/submit'],
    loginUrlPatterns: ['/login'],
    loginUsernameSelectors: ['#username'],
    loginPasswordSelectors: ['#password'],
    cookiePolicy: 'session-only',
    adapter: 'synthetic',
    ...patch,
  }
}

function vector(input: RawValues): unknown[] {
  return [
    input.id,
    input.name,
    input.domainsJson,
    input.homeUrl,
    input.enabled,
    input.problemUrlPatternsJson,
    input.submitUrlPatternsJson,
    input.loginUrlPatternsJson,
    input.loginUsernameSelectorsJson,
    input.loginPasswordSelectorsJson,
    input.cookiePolicy,
    input.adapter,
    input.now,
    input.now,
  ]
}

function attempt(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
  } catch (error) {
    if (error instanceof assert.AssertionError) throw error
    return { ok: false, error }
  }
}

function errorInfo(error: unknown) {
  return error instanceof Error
    ? {
        constructor: error.constructor.name,
        name: error.name,
        code: 'code' in error ? error.code : undefined,
        message: error.message,
      }
    : { primitive: error }
}

function comparable(result: Outcome) {
  return result.ok ? result : { ok: false, error: errorInfo(result.error) }
}

function snapshot(db: NativeDatabase.Database) {
  const names = db
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name",
    )
    .all()
  const columns = db.prepare<[], { name: string }>('PRAGMA table_info(site_configs)').all()
  return {
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    tables: names.map(({ name }) => ({
      name,
      rows: db.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}"`).all(),
    })),
    storage: db
      .prepare(
        `SELECT ${columns.map(({ name }) => `typeof("${name}") AS "${name}"`).join(',')} FROM site_configs`,
      )
      .all(),
    counters: db.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    pragmas: ['foreign_keys', 'query_only', 'journal_mode', 'user_version', 'schema_version'].map(
      (key) => [key, db.pragma(key)],
    ),
    inTransaction: db.inTransaction,
  }
}

function observe(db: NativeDatabase.Database, trace: string[]) {
  const descriptor = Object.getOwnPropertyDescriptor(db, 'prepare')
  const queries: string[] = []
  const bindings: unknown[][] = []
  const results: NativeDatabase.RunResult[] = []
  const failures: { stage: string; error: unknown }[] = []
  const options: {
    transform?: (result: NativeDatabase.RunResult) => unknown
    beforePrepare?: () => void
  } = {}
  db.prepare = new Proxy(db.prepare, {
    apply(target, receiver, args: unknown[]) {
      const query = String(args[0])
      queries.push(query)
      if (!/^\s*(?:insert into site_configs|with ["`]?site_create_values)/i.test(query))
        return Reflect.apply(target, receiver, args)
      trace.push('prepare')
      options.beforePrepare?.()
      let statement: NativeDatabase.Statement
      try {
        statement = Reflect.apply(target, receiver, args)
      } catch (error) {
        failures.push({ stage: 'prepare', error })
        throw error
      }
      statement.run = new Proxy(statement.run, {
        apply(nativeRun, nativeReceiver, raw: unknown[]) {
          trace.push('run')
          bindings.push(raw)
          let result: NativeDatabase.RunResult
          try {
            result = Reflect.apply(nativeRun, nativeReceiver, raw)
          } catch (error) {
            failures.push({ stage: 'run', error })
            throw error
          }
          results.push(result)
          return options.transform ? options.transform(result) : result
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

function paired(
  operation: (context: Scenario) => unknown,
  options: {
    setup?: (db: NativeDatabase.Database) => void
    safeIntegers?: boolean
    readonly?: boolean
    now?: unknown
    qualified?: boolean
  } = {},
) {
  const observations = []
  for (const original of [true, false]) {
    const created = fixture()
    let db = created.db
    const trace: string[] = []
    const events: Scenario['events'] = []
    const oldNow = Date.now,
      oldUuid = crypto.randomUUID
    let restore = () => {},
      off = () => {}
    try {
      options.setup?.(db)
      if (options.readonly) {
        closeDb()
        db = new NativeDatabase(created.filename, { readonly: true, fileMustExist: true })
        handles.add(db)
        db.pragma('foreign_keys = ON')
      }
      if (options.safeIntegers) db.defaultSafeIntegers(true)
      const before = snapshot(db)
      Date.now = new Proxy(oldNow, {
        apply() {
          trace.push('clock')
          return Object.hasOwn(options, 'now') ? options.now : NOW
        },
      })
      crypto.randomUUID = new Proxy(oldUuid, {
        apply() {
          trace.push('uuid')
          return UUID
        },
      })
      off = subscribeDataChanges((event) => {
        trace.push('event')
        events.push({ ...event, inTransaction: db.inTransaction })
      })
      const observer = observe(db, trace)
      restore = observer.restore
      const create = original
        ? createOldSiteService({ getDb, nowMillis, crypto, emitDataChanged })
        : createSite
      const returned = operation({
        db,
        filename: created.filename,
        original,
        create,
        prepare: original ? oldPrepareCreateSiteInsert : prepareCreateSiteInsert,
        trace,
        events,
        observer,
      })
      restore()
      const after = db.open ? snapshot(db) : 'closed'
      if (options.readonly) assert.deepEqual(after, before)
      observations.push({
        returned,
        trace,
        events,
        bindings: observer.bindings,
        descriptors: observer.results.map((result) => Object.getOwnPropertyDescriptors(result)),
        after,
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
  if (!options.qualified) assert.deepEqual(observations[1], observations[0])
  return observations
}

function rawRun(context: Scenario, input: RawValues): Outcome {
  const { db, prepare, observer, events, trace } = context
  const result = attempt(() => {
    const prepared = prepare(db)
    return Reflect.apply(prepared.run, prepared, [input])
  })
  assert.equal(observer.queries.length, 1)
  assert.equal(observer.bindings.length, 1)
  assert.deepEqual(trace, ['prepare', 'run'])
  const expected = vector(input),
    actual = observer.bindings[0]
  assert.equal(actual.length, 14)
  actual.forEach((value, index) =>
    assert.ok(Object.is(value, expected[index]), `raw argument ${index + 1}`),
  )
  assert.ok(Object.is(actual[12], actual[13]), 'Both time slots reuse the captured raw reference')
  if (result.ok) {
    assert.equal(result.value, observer.results[0])
    assert.equal(Object.getPrototypeOf(result.value), Object.prototype)
  } else
    assert.equal(
      result.error,
      observer.failures[0].error,
      'Retain the actual native thrown identity',
    )
  assert.deepEqual(events, [])
  return result
}

function create(context: Scenario, input: unknown): Outcome {
  const result = attempt(() => Reflect.apply(context.create, undefined, [input]))
  if (!result.ok && context.observer.failures.length)
    assert.equal(result.error, context.observer.failures.at(-1)?.error)
  return result
}

function audit(
  db: NativeDatabase.Database,
  timing: 'BEFORE' | 'AFTER',
  raise?: 'IGNORE' | 'FAIL' | 'ABORT',
): void {
  db.exec(`CREATE TRIGGER proof_${timing.toLowerCase()} ${timing} INSERT ON site_configs BEGIN
    INSERT INTO proof_audit SELECT '${timing}',${COLUMNS.map((column) => `NEW.${column}`).join(',')};
    ${raise ? `SELECT RAISE(${raise}${raise === 'IGNORE' ? '' : ", 'synthetic create refusal'"});` : ''} END`)
}

before(() => {
  assert.ok(process.versions.electron, 'Requires the installed actual Electron/native ABI')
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
    db.exec(`DELETE FROM site_configs;
      INSERT INTO site_configs(id,name,domains_json,home_url,enabled,is_builtin,created_at,updated_at)
      VALUES ('builtin','Synthetic','["example.test"]','https://example.test',1,1,0,1);
      CREATE TABLE proof_audit AS SELECT '' AS phase,* FROM site_configs WHERE 0`)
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
  assert.equal(
    [...handles].every((db) => !db.open),
    true,
  )
  console.log(`[EVIDENCE] Fresh native create fixtures retained without cleanup: ${run}`)
})

test('native eager fourteen-argument result identity, descriptors, all sixteen values and storage classes', () => {
  for (const safeIntegers of [false, true]) {
    paired(
      (context) => {
        const result = rawRun(context, values())
        assert.equal(result.ok, true)
        assert.equal(context.observer.results[0].changes, 1)
        assert.equal(
          typeof context.observer.results[0].lastInsertRowid,
          safeIntegers ? 'bigint' : 'number',
        )
        const row = context.db.prepare('SELECT * FROM site_configs WHERE id=?').get('site')
        assert.ok(row && typeof row === 'object')
        assert.deepEqual(Object.keys(row), COLUMNS)
        assert.equal(Reflect.get(row, 'is_builtin'), safeIntegers ? 0n : 0)
        assert.equal(Reflect.get(row, 'deleted_at'), null)
        assert.equal(Reflect.get(row, 'created_at'), safeIntegers ? BigInt(NOW) : NOW)
        assert.equal(Reflect.get(row, 'updated_at'), safeIntegers ? BigInt(NOW) : NOW)
        assert.equal(Reflect.get(row, 'login_url_patterns_json'), '["/login"]')
        return comparable(result)
      },
      { safeIntegers },
    )
  }
})

test('raw IDs and raw instant types preserve affinity, UTF8, NULL and native binding diagnostics', () => {
  for (const id of [
    '',
    ' ',
    'quoted\'"%_',
    '\0',
    '\ud800',
    '\udc00',
    '\u{1f600}',
    null,
    undefined,
    0,
    1n,
    Buffer.from('site'),
  ]) {
    paired((context) => comparable(rawRun(context, values({ id }))))
  }
  for (const now of [
    0,
    -1,
    1.5,
    Number.MAX_SAFE_INTEGER + 1,
    8640000000000001,
    '123',
    'raw-time',
    '',
    null,
    undefined,
    NaN,
    Infinity,
    -Infinity,
    9223372036854775807n,
    -9223372036854775808n,
    9223372036854775808n,
    Buffer.from('time'),
    [],
    [17],
    [17, 18],
    {},
    new Date(0),
    true,
  ]) {
    paired((context) => comparable(rawRun(context, values({ now }))))
  }
})

test('every serialized field keeps raw scalar/container values and first-invalid/combined-constraint priority', () => {
  const fields = [
    'name',
    'domainsJson',
    'homeUrl',
    'enabled',
    'problemUrlPatternsJson',
    'submitUrlPatternsJson',
    'loginUrlPatternsJson',
    'loginUsernameSelectorsJson',
    'loginPasswordSelectorsJson',
    'cookiePolicy',
    'adapter',
  ] as const
  for (const field of fields) {
    for (const raw of [null, undefined, '', 0, Buffer.from('raw'), [], ['one', 'two'], {}, false]) {
      paired((context) => comparable(rawRun(context, values({ [field]: raw }))))
    }
  }
  for (const patch of [
    { name: null, domainsJson: null },
    { homeUrl: null, now: null },
    { id: 'builtin', name: null },
    { name: {}, now: [] },
    { name: [], loginUrlPatternsJson: ['shifted', 'time'], now: [] },
    { cookiePolicy: ['cookie', 'adapter', 'time1', 'time2'], adapter: [], now: [] },
    { id: ['site', 'extra'], name: [] },
    { id: Symbol('bad-id'), name: 9223372036854775808n },
    { name: {}, adapter: Symbol('bad-adapter') },
  ])
    paired((context) => comparable(rawRun(context, values(patch))))
})

test('successful create captures the JavaScript ID, normalizes enabled only and ignores builtin input', () => {
  for (const id of ['site', '\ud800', '\0', 47, Buffer.from('buffer-id')]) {
    paired((context) => {
      const data = draft({ id })
      Object.defineProperty(data, 'isBuiltin', {
        get() {
          throw new Error('Unexpected isBuiltin read')
        },
      })
      const result = create(context, data)
      assert.deepEqual(result, { ok: true, value: id })
      if (result.ok) assert.equal(result.value, id)
      assert.deepEqual(context.trace, ['clock', 'prepare', 'run', 'event'])
      assert.deepEqual(context.events, [{ tables: ['sites'], inTransaction: false }])
      return comparable(result)
    })
  }
  for (const enabled of [false, 0, '', null, undefined, true, [], {}, 'false', 1]) {
    paired((context) => {
      const result = create(context, draft({ enabled }))
      assert.equal(result.ok, true)
      assert.equal(
        context.db.prepare('SELECT enabled FROM site_configs WHERE id=?').pluck().get('site'),
        enabled ? 1 : 0,
      )
      return comparable(result)
    })
  }
})

test('BEFORE and AFTER triggers receive original NEW values, while IGNORE0 still emits and returns ID', () => {
  paired(
    (context) => {
      const result = rawRun(context, values())
      const records = context.db.prepare('SELECT * FROM proof_audit ORDER BY phase DESC').all()
      assert.equal(records.length, 2)
      const row = context.db.prepare('SELECT * FROM site_configs WHERE id=?').get('site')
      assert.ok(row && typeof row === 'object')
      assert.deepEqual(records, [
        { phase: 'BEFORE', ...row },
        { phase: 'AFTER', ...row },
      ])
      return comparable(result)
    },
    {
      setup(db) {
        audit(db, 'BEFORE')
        audit(db, 'AFTER')
      },
    },
  )
  for (const raise of ['IGNORE', 'FAIL', 'ABORT'] as const) {
    paired(
      (context) => {
        const result = create(context, draft())
        assert.equal(result.ok, raise === 'IGNORE')
        assert.equal(
          context.db.prepare('SELECT COUNT(*) FROM site_configs WHERE id=?').pluck().get('site'),
          0,
        )
        assert.equal(
          context.db.prepare('SELECT COUNT(*) FROM proof_audit').pluck().get(),
          raise === 'ABORT' ? 0 : 1,
        )
        assert.deepEqual(
          context.events,
          raise === 'IGNORE' ? [{ tables: ['sites'], inTransaction: false }] : [],
        )
        if (raise === 'IGNORE') {
          assert.deepEqual(result, { ok: true, value: 'site' })
          assert.equal(context.observer.results[0].changes, 0)
        }
        return comparable(result)
      },
      {
        setup(db) {
          audit(db, 'BEFORE', raise)
        },
      },
    )
  }
})

test('duplicate and builtin collisions preserve the first autocommit and native primary-key failure', () => {
  for (const collision of ['site', 'builtin']) {
    paired((context) => {
      assert.equal(create(context, draft()).ok, true)
      const result = create(context, draft({ id: collision }))
      assert.equal(result.ok, false)
      if (!result.ok) {
        const error = errorInfo(result.error)
        assert.ok('code' in error)
        assert.equal(error.code, 'SQLITE_CONSTRAINT_PRIMARYKEY')
      }
      assert.deepEqual(context.events, [{ tables: ['sites'], inTransaction: false }])
      assert.equal(
        context.db.prepare('SELECT is_builtin FROM site_configs WHERE id=?').pluck().get('builtin'),
        1,
      )
      return comparable(result)
    })
  }
})

test('query_only and actual readonly perform the native INSERT attempt and preserve thrown identity', () => {
  for (const readonly of [false, true]) {
    paired(
      (context) => {
        const result = rawRun(context, values())
        assert.equal(result.ok, false)
        if (!result.ok) {
          const error = errorInfo(result.error)
          assert.ok('code' in error)
          assert.equal(error.code, 'SQLITE_READONLY')
        }
        return comparable(result)
      },
      readonly
        ? { readonly: true }
        : {
            setup(db) {
              db.pragma('query_only = ON')
            },
          },
    )
  }
})

test('caller commit, rollback, native savepoint and real deferred-FK COMMIT preserve scoped sites events', () => {
  for (const mode of ['commit', 'rollback', 'savepoint', 'deferred']) {
    paired(
      (context) => {
        const marks: unknown[] = []
        const result = attempt(() =>
          withDataChangeTransaction(() =>
            context.db.transaction(() => {
              assert.deepEqual(create(context, draft()), { ok: true, value: 'site' })
              assert.deepEqual(context.events, [])
              if (mode === 'rollback') throw new Error('outer rollback')
              if (mode === 'savepoint') {
                const inner = attempt(() =>
                  withDataChangeTransaction(() =>
                    context.db.transaction(() => {
                      assert.equal(create(context, draft({ id: 'rolled-inner' })).ok, true)
                      throw new Error('inner rollback')
                    })(),
                  ),
                )
                assert.equal(inner.ok, false)
                assert.equal(create(context, draft({ id: 'kept' })).ok, true)
              }
              if (mode === 'deferred')
                context.db.prepare('INSERT INTO proof_child VALUES (?)').run('missing')
              marks.push({
                returned: 'callback-completed',
                inTransaction: context.db.inTransaction,
              })
              return 'callback-completed'
            })(),
          ),
        )
        assert.equal(context.db.inTransaction, false)
        const ids = context.db
          .prepare("SELECT id FROM site_configs WHERE id!='builtin' ORDER BY id")
          .pluck()
          .all()
        if (mode === 'rollback' || mode === 'deferred') {
          assert.equal(result.ok, false)
          assert.deepEqual(ids, [])
          assert.deepEqual(context.events, [])
        } else {
          assert.deepEqual(result, { ok: true, value: 'callback-completed' })
          assert.deepEqual(ids, mode === 'savepoint' ? ['kept', 'site'] : ['site'])
          assert.deepEqual(context.events, [{ tables: ['sites'], inTransaction: false }])
        }
        if (mode === 'deferred') {
          assert.deepEqual(marks, [{ returned: 'callback-completed', inTransaction: true }])
          assert.equal(result.ok, false)
          if (!result.ok) {
            const error = errorInfo(result.error)
            assert.ok('code' in error)
            assert.equal(error.code, 'SQLITE_CONSTRAINT_FOREIGNKEY')
          }
        }
        return { result: comparable(result), marks }
      },
      {
        setup(db) {
          db.exec(
            'CREATE TABLE proof_parent(id TEXT PRIMARY KEY); CREATE TABLE proof_child(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED)',
          )
        },
      },
    )
  }
})

test('guarded reentrant listeners see rows synchronously without changing captured ID or causing rejection', () => {
  paired((context) => {
    const data = draft(),
      marks: unknown[] = []
    let entered = false,
      throws = 0
    const offThrow = subscribeDataChanges(() => {
      throws++
      throw new Error('guarded listener')
    })
    const offNested = subscribeDataChanges(() => {
      marks.push(
        context.db
          .prepare("SELECT id FROM site_configs WHERE id!='builtin' ORDER BY id")
          .pluck()
          .all(),
      )
      data.id = 'mutated-after-event'
      if (entered) return
      entered = true
      marks.push(create(context, draft({ id: 'nested' })))
    })
    let result: Outcome
    try {
      result = create(context, data)
    } finally {
      offNested()
      offThrow()
    }
    // Assertions stay outside guarded subscribers, which intentionally swallow listener exceptions.
    assert.deepEqual(result, { ok: true, value: 'site' })
    assert.deepEqual(marks, [['site'], ['nested', 'site'], { ok: true, value: 'nested' }])
    assert.equal(throws, 2)
    return { result: comparable(result), marks, throws }
  })
})

test('controlled clock/UUID/getter ordering and ignored result seams retain real native storage', () => {
  paired((context) => {
    const source = draft({ id: '' }),
      data = {},
      counts = new Map<string, number>()
    for (const [key, value] of Object.entries(source)) {
      Object.defineProperty(data, key, {
        get() {
          const count = (counts.get(key) ?? 0) + 1
          counts.set(key, count)
          context.trace.push(`${key}:${count}`)
          return OPTIONAL.some((field) => field === key) ? [`${count}:${key}`] : value
        },
      })
    }
    const result = create(context, data)
    assert.deepEqual(result, { ok: true, value: UUID })
    assert.deepEqual(context.trace, [
      'clock',
      'id:1',
      'uuid',
      'prepare',
      'name:1',
      'domains:1',
      'homeUrl:1',
      'enabled:1',
      ...OPTIONAL.flatMap((key) => [`${key}:1`, `${key}:2`]),
      'cookiePolicy:1',
      'adapter:1',
      'run',
      'event',
    ])
    assert.equal(
      context.db
        .prepare('SELECT login_url_patterns_json FROM site_configs WHERE id=?')
        .pluck()
        .get(UUID),
      '["2:loginUrlPatterns"]',
    )
    return comparable(result)
  })
  for (const resultMode of ['undefined', 'throwing-getters']) {
    paired((context) => {
      context.observer.options.transform = () =>
        resultMode === 'undefined'
          ? undefined
          : {
              get changes() {
                throw new Error('changes must not be read')
              },
              get lastInsertRowid() {
                throw new Error('rowid must not be read')
              },
            }
      const result = create(context, draft())
      assert.deepEqual(result, { ok: true, value: 'site' })
      assert.deepEqual(context.events, [{ tables: ['sites'], inTransaction: false }])
      return comparable(result)
    })
  }
  for (const now of [undefined, Buffer.from('raw-clock')]) {
    paired(
      (context) => {
        const result = create(context, draft())
        const binds = context.observer.bindings[0]
        assert.equal(binds.length, 14)
        assert.ok(Object.is(binds[12], now) && Object.is(binds[13], now))
        assert.equal(context.trace.filter((entry) => entry === 'clock').length, 1)
        return comparable(result)
      },
      { now },
    )
  }
})

test('actual import retains duplicate/builtin refusal and IGNORE counts without adding authorization policy', () => {
  paired(
    (context) => {
      const importer = context.original
        ? createOriginalImportCaller({ createSite: context.create, getSiteById, updateSite })
        : confirmImportSites
      const sites = ['new', 'new', 'builtin', 'ignored', 'after'].map((id) => ({
        ...draft({ id }),
        isBuiltin: true,
      }))
      const result = attempt(() => Reflect.apply(importer, undefined, [sites, []]))
      assert.deepEqual(result, { ok: true, value: { imported: 3, overwritten: 0 } })
      assert.deepEqual(
        context.db.prepare('SELECT id,is_builtin FROM site_configs ORDER BY id').all(),
        [
          { id: 'after', is_builtin: 0 },
          { id: 'builtin', is_builtin: 1 },
          { id: 'new', is_builtin: 0 },
        ],
      )
      assert.deepEqual(
        context.events,
        Array.from({ length: 3 }, () => ({ tables: ['sites'], inTransaction: false })),
      )
      return comparable(result)
    },
    {
      setup(db) {
        db.exec(
          "CREATE TRIGGER proof_ignore BEFORE INSERT ON site_configs WHEN NEW.id='ignored' BEGIN SELECT RAISE(IGNORE); END",
        )
      },
    },
  )
})

test('eager prepared reuse, closed handles, replacement, reopen and explicit alternate connections stay uncached', () => {
  paired((context) => {
    const prepared = context.prepare(context.db)
    const first: NativeDatabase.RunResult = Reflect.apply(prepared.run, prepared, [values()])
    const second: NativeDatabase.RunResult = Reflect.apply(prepared.run, prepared, [
      values({ id: 'second' }),
    ])
    assert.equal(first.changes, 1)
    assert.equal(second.changes, 1)
    context.observer.restore()
    closeDb()
    const closedPrepare = attempt(() => context.prepare(context.db))
    const closedRun = attempt(() =>
      Reflect.apply(prepared.run, prepared, [values({ id: 'closed' })]),
    )
    assert.equal(closedPrepare.ok, false)
    assert.equal(closedRun.ok, false)
    const missingService = attempt(() => Reflect.apply(context.create, undefined, [draft()]))
    assert.equal(missingService.ok, false)
    const replacement = fixture()
    assert.equal(
      Reflect.apply(context.create, undefined, [draft({ id: 'replacement' })]),
      'replacement',
    )
    const replacementState = snapshot(replacement.db)
    closeDb()
    const reopened = initDbAtPath(context.filename)
    handles.add(reopened)
    assert.equal(Reflect.apply(context.create, undefined, [draft({ id: 'reopened' })]), 'reopened')
    const alternatePath = contained(`${++ordinal}-alternate.sqlite`)
    fs.copyFileSync(template, alternatePath, fs.constants.COPYFILE_EXCL)
    assert.equal(fs.realpathSync.native(alternatePath), alternatePath)
    const alternate = new NativeDatabase(alternatePath)
    handles.add(alternate)
    try {
      alternate.pragma('foreign_keys = ON')
      const alternatePrepared = context.prepare(alternate)
      Reflect.apply(alternatePrepared.run, alternatePrepared, [values({ id: 'alternate' })])
      assert.equal(
        reopened.prepare('SELECT COUNT(*) FROM site_configs WHERE id=?').pluck().get('alternate'),
        0,
      )
      return {
        closedPrepare: comparable(closedPrepare),
        closedRun: comparable(closedRun),
        missingService: comparable(missingService),
        replacement: replacementState,
        reopened: snapshot(reopened),
        alternate: snapshot(alternate),
      }
    } finally {
      alternate.close()
    }
  })
})

test('frozen030 qualifications retain exact changed-default, missing-column and INSTEAD OF view differences', () => {
  const cases = [
    'default',
    'deleted_at',
    'name',
    'login_url_patterns_json',
    'view-full',
    'view-missing',
  ] as const
  for (const kind of cases) {
    const observed = paired(
      (context) => {
        const result = attempt(() => {
          const prepared = context.prepare(context.db)
          return Reflect.apply(prepared.run, prepared, [values()])
        })
        if (!result.ok) {
          assert.equal(result.error, context.observer.failures[0].error)
          const error = errorInfo(result.error)
          assert.ok('code' in error)
          assert.equal(error.constructor, 'SqliteError')
          assert.equal(error.code, 'SQLITE_ERROR')
          assert.equal(
            error.message,
            `table site_configs has no column named ${kind === 'view-missing' ? 'deleted_at' : kind}`,
          )
          assert.deepEqual(context.trace, ['prepare'])
        }
        if (kind === 'default') {
          assert.equal(result.ok, true)
          assert.equal(
            context.db
              .prepare('SELECT deleted_at FROM site_configs WHERE id=?')
              .pluck()
              .get('site'),
            context.original ? 73 : null,
          )
        } else if (kind === 'view-full') {
          assert.equal(result.ok, true)
          assert.equal(context.observer.results[0].changes, 0)
          assert.equal(context.db.prepare('SELECT COUNT(*) FROM proof_audit').pluck().get(), 1)
        } else
          assert.equal(
            result.ok,
            context.original && (kind === 'deleted_at' || kind === 'view-missing'),
          )
        return comparable(result)
      },
      {
        qualified: true,
        setup(db) {
          if (kind === 'default') {
            db.exec(
              'ALTER TABLE site_configs DROP COLUMN deleted_at; ALTER TABLE site_configs ADD COLUMN deleted_at INTEGER DEFAULT 73',
            )
          } else if (kind === 'view-full' || kind === 'view-missing') {
            const selected = COLUMNS.filter(
              (column) => kind === 'view-full' || column !== 'deleted_at',
            )
            db.exec(
              `ALTER TABLE site_configs RENAME TO site_storage; CREATE VIEW site_configs AS SELECT ${selected.join(',')} FROM site_storage`,
            )
            db.exec(
              kind === 'view-full'
                ? `CREATE TRIGGER proof_view INSTEAD OF INSERT ON site_configs BEGIN INSERT INTO proof_audit SELECT 'VIEW',${COLUMNS.map((column) => `NEW.${column}`).join(',')}; END`
                : "CREATE TRIGGER proof_view INSTEAD OF INSERT ON site_configs BEGIN INSERT INTO proof_audit(phase,id) VALUES ('VIEW',NEW.id); END",
            )
          } else db.exec(`ALTER TABLE site_configs DROP COLUMN ${kind}`)
        },
      },
    )
    if (kind === 'name' || kind === 'login_url_patterns_json' || kind === 'view-full')
      assert.deepEqual(observed[1], observed[0])
    else assert.notDeepEqual(observed[1], observed[0])
    console.log(
      `[QUALIFIED] ${kind}: ${JSON.stringify(observed.map(({ returned, trace }) => ({ returned, trace })))}`,
    )
  }
})

function ordinary(db: NativeDatabase.Database, input: RawValues, encodeTime = false) {
  return createDrizzleClient(db)
    .insert(siteConfigs)
    .values({
      id: sql`${sql.placeholder('id')}`,
      name: sql`${sql.placeholder('name')}`,
      domains_json: sql`${sql.placeholder('domainsJson')}`,
      home_url: sql`${sql.placeholder('homeUrl')}`,
      enabled: sql`${sql.placeholder('enabled')}`,
      problem_url_patterns_json: sql`${sql.placeholder('problemUrlPatternsJson')}`,
      submit_url_patterns_json: sql`${sql.placeholder('submitUrlPatternsJson')}`,
      cookie_policy: sql`${sql.placeholder('cookiePolicy')}`,
      adapter: sql`${sql.placeholder('adapter')}`,
      is_builtin: sql`0`,
      deleted_at: sql`null`,
      created_at: encodeTime ? new Date(1.5) : sql`${sql.placeholder('now')}`,
      updated_at: encodeTime ? new Date(1.5) : sql`${sql.placeholder('now')}`,
      login_url_patterns_json: sql`${sql.placeholder('loginUrlPatternsJson')}`,
      login_username_selectors_json: sql`${sql.placeholder('loginUsernameSelectorsJson')}`,
      login_password_selectors_json: sql`${sql.placeholder('loginPasswordSelectorsJson')}`,
    })
    .prepare()
    .run(input)
}

test('native unsafe controls distinguish Date/default/missing-key/conflict and captured-ID or event changes', () => {
  for (const control of [
    'date',
    'undefined-default',
    'missing-key',
    'conflict-ignore',
    'selected-id',
    'changes-gate',
  ]) {
    const observed = paired(
      (context) => {
        const input = values({
          now: control === 'date' ? 1.5 : NOW,
          id:
            control === 'conflict-ignore'
              ? 'builtin'
              : control === 'selected-id'
                ? '\ud800'
                : 'site',
          enabled: control === 'undefined-default' ? undefined : 1,
          loginUrlPatternsJson: control === 'missing-key' ? undefined : '["/login"]',
        })
        const result = attempt(() => {
          if (!context.original && control === 'date') return ordinary(context.db, input, true)
          if (!context.original && control === 'missing-key')
            Reflect.deleteProperty(input, 'loginUrlPatternsJson')
          if (!context.original && control === 'undefined-default') input.enabled = 1
          if (!context.original && control === 'conflict-ignore')
            return context.db
              .prepare(
                `INSERT OR IGNORE INTO site_configs
          (id,name,domains_json,home_url,enabled,problem_url_patterns_json,submit_url_patterns_json,login_url_patterns_json,
           login_username_selectors_json,login_password_selectors_json,cookie_policy,adapter,is_builtin,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,?,?)`,
              )
              .run(...vector(input))
          const prepared = context.prepare(context.db)
          const native: NativeDatabase.RunResult = Reflect.apply(prepared.run, prepared, [input])
          if (control === 'selected-id')
            return context.original
              ? input.id
              : context.db.prepare('SELECT id FROM site_configs WHERE id=?').pluck().get(input.id)
          if (control === 'changes-gate')
            return { id: input.id, topics: context.original || native.changes ? ['sites'] : [] }
          return native
        })
        if (control === 'date') {
          assert.equal(result.ok, true)
          assert.equal(
            context.db
              .prepare('SELECT created_at FROM site_configs WHERE id=?')
              .pluck()
              .get('site'),
            context.original ? 1.5 : 1,
          )
        }
        if (control === 'selected-id') {
          assert.equal(result.ok, true)
          if (result.ok) assert.equal(result.value, context.original ? '\ud800' : '\ufffd')
        }
        if (control === 'changes-gate')
          assert.deepEqual(result, {
            ok: true,
            value: { id: 'site', topics: context.original ? ['sites'] : [] },
          })
        return comparable(result)
      },
      {
        qualified: true,
        setup(db) {
          if (control === 'changes-gate') audit(db, 'BEFORE', 'IGNORE')
        },
      },
    )
    // Result or persisted state must differ; query text and observed call vectors alone do not count.
    assert.notDeepEqual(
      { result: observed[1].returned, after: observed[1].after },
      { result: observed[0].returned, after: observed[0].after },
      control,
    )
  }
})

test('schema-order and extra-bound-zero unsafe controls both succeed but write different native container cells', () => {
  for (const control of ['schema-order', 'extra-zero']) {
    const observed = paired(
      (context) => {
        const input = values({ loginUrlPatternsJson: ['login', 'username', 'password'], now: [] })
        let result: unknown
        if (context.original) {
          const prepared = context.prepare(context.db)
          result = Reflect.apply(prepared.run, prepared, [input])
        } else if (control === 'schema-order') result = ordinary(context.db, input)
        else {
          const binds = vector(input)
          binds.splice(12, 0, 0)
          assert.equal(binds.length, 15)
          result = context.db
            .prepare(
              `INSERT INTO site_configs
          (id,name,domains_json,home_url,enabled,problem_url_patterns_json,submit_url_patterns_json,login_url_patterns_json,
           login_username_selectors_json,login_password_selectors_json,cookie_policy,adapter,is_builtin,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            )
            .run(...binds)
        }
        assert.ok(result && typeof result === 'object')
        assert.equal(Reflect.get(result, 'changes'), 1)
        const row = context.db.prepare('SELECT * FROM site_configs WHERE id=?').get('site')
        assert.ok(row && typeof row === 'object')
        if (control === 'extra-zero') {
          const cells = Object.fromEntries(
            ['is_builtin', 'created_at', 'updated_at'].map((key) => [key, Reflect.get(row, key)]),
          )
          assert.deepEqual(
            cells,
            context.original
              ? { is_builtin: 0, created_at: 'session-only', updated_at: 'synthetic' }
              : { is_builtin: 'session-only', created_at: 'synthetic', updated_at: 0 },
          )
        }
        return row
      },
      { qualified: true },
    )
    assert.notDeepEqual(observed[1].returned, observed[0].returned, control)
  }
})
