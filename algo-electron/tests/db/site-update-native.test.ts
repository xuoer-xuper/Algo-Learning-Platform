import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import NativeDatabase from 'better-sqlite3'
import { eq, sql } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import * as product from '../../electron/db/repositories/site/crud'
import { confirmImportSites } from '../../electron/db/repositories/site/importExport'
import { prepareSiteUpdate } from '../../electron/db/repositories/site/update'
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
  oldPrepareSiteUpdate,
  createOriginalSiteService,
  createOriginalImportCaller,
  ORIGINAL_UPDATE_SQL,
  type OriginalUpdateValues,
} from './site-update-oracle'

const ROOT = path.resolve('tmp', 'site-update-native')
const NOW = 1768443630123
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
const TARGETS = [
  'name',
  'domains_json',
  'home_url',
  'enabled',
  'problem_url_patterns_json',
  'submit_url_patterns_json',
  'login_url_patterns_json',
  'login_username_selectors_json',
  'login_password_selectors_json',
  'cookie_policy',
  'adapter',
  'updated_at',
] as const
const FIELDS = [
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
  'now',
  'id',
] as const
const OPTIONAL = [
  'problemUrlPatterns',
  'submitUrlPatterns',
  'loginUrlPatterns',
  'loginUsernameSelectors',
  'loginPasswordSelectors',
] as const
type RawValues = Record<keyof OriginalUpdateValues, unknown>
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Context = {
  db: NativeDatabase.Database
  filename: string
  original: boolean
  prepare: typeof prepareSiteUpdate
  service: Pick<typeof product, 'getSiteById' | 'updateSite'>
  trace: string[]
  events: (DataChangedPayload & { inTransaction: boolean })[]
  observer: ReturnType<typeof observe>
  clock: { onRead?: () => void }
}
let run: string,
  template: string,
  ordinal = 0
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

function copyFixture(): string {
  const filename = contained(`${++ordinal}.sqlite`)
  fs.copyFileSync(template, filename, fs.constants.COPYFILE_EXCL)
  assert.equal(fs.realpathSync.native(filename), filename)
  return filename
}

function fixture() {
  const filename = copyFixture(),
    db = initDbAtPath(filename)
  handles.add(db)
  assert.equal(getDb(), db)
  assert.equal(db.name, filename)
  return { db, filename }
}

function values(patch: Partial<RawValues> = {}): RawValues {
  return {
    name: 'Changed',
    domainsJson: '["changed.test"]',
    homeUrl: 'https://changed.test',
    enabled: 0,
    problemUrlPatternsJson: '["/p"]',
    submitUrlPatternsJson: '["/s"]',
    loginUrlPatternsJson: '["/l"]',
    loginUsernameSelectorsJson: '["#u"]',
    loginPasswordSelectorsJson: '["#p"]',
    cookiePolicy: 'changed-cookie',
    adapter: 'changed-adapter',
    now: NOW,
    id: 'site',
    ...patch,
  }
}

function draft(patch: Record<string, unknown> = {}) {
  return {
    id: 'site',
    name: 'Changed',
    domains: ['changed.test'],
    homeUrl: 'https://changed.test',
    enabled: false,
    problemUrlPatterns: ['/p'],
    submitUrlPatterns: ['/s'],
    loginUrlPatterns: ['/l'],
    loginUsernameSelectors: ['#u'],
    loginPasswordSelectors: ['#p'],
    cookiePolicy: 'changed-cookie',
    adapter: 'changed-adapter',
    isBuiltin: false,
    ...patch,
  }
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
  const tables = db
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name",
    )
    .all()
  const columns = db.prepare<[], { name: string }>('PRAGMA table_info(site_configs)').all()
  return {
    schema: db.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    tables: tables.map(({ name }) => ({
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
  const calls: { kind: string; args: unknown[] }[] = [],
    queries: string[] = []
  const results: NativeDatabase.RunResult[] = [],
    failures: { stage: string; error: unknown }[] = []
  const hooks: {
    afterDetail?: () => void
    beforePrepare?: () => void
    beforeRun?: () => void
    transform?: (result: NativeDatabase.RunResult) => unknown
  } = {}
  let inside = false
  db.prepare = new Proxy(db.prepare, {
    apply(target, receiver, args: unknown[]) {
      const query = String(args[0])
      if (inside) return Reflect.apply(target, receiver, args)
      queries.push(query)
      const kind =
        /^\s*select\b/i.test(query) && query.includes('site_configs')
          ? 'detail'
          : /^\s*(?:update site_configs|with ["`]?site_update_values)/i.test(query)
            ? 'write'
            : null
      if (!kind) return Reflect.apply(target, receiver, args)
      trace.push(`${kind}-prepare`)
      let statement: NativeDatabase.Statement
      inside = true
      try {
        if (kind === 'write') hooks.beforePrepare?.()
        statement = Reflect.apply(target, receiver, args)
      } catch (error) {
        failures.push({ stage: `${kind}-prepare`, error })
        throw error
      } finally {
        inside = false
      }
      if (kind === 'write')
        statement.run = new Proxy(statement.run, {
          apply(runStatement, runReceiver, raw: unknown[]) {
            trace.push('write-run')
            calls.push({ kind, args: raw })
            inside = true
            let result: NativeDatabase.RunResult
            try {
              hooks.beforeRun?.()
              result = Reflect.apply(runStatement, runReceiver, raw)
            } catch (error) {
              failures.push({ stage: 'write-run', error })
              throw error
            } finally {
              inside = false
            }
            results.push(result)
            return hooks.transform ? hooks.transform(result) : result
          },
        })
      else
        statement.get = new Proxy(statement.get, {
          apply(getStatement, getReceiver, raw: unknown[]) {
            trace.push('detail-get')
            calls.push({ kind, args: raw })
            inside = true
            try {
              const result: unknown = Reflect.apply(getStatement, getReceiver, raw)
              hooks.afterDetail?.()
              return result
            } catch (error) {
              failures.push({ stage: 'detail-get', error })
              throw error
            } finally {
              inside = false
            }
          },
        })
      return statement
    },
  })
  return {
    calls,
    queries,
    results,
    failures,
    hooks,
    restore() {
      if (descriptor) Object.defineProperty(db, 'prepare', descriptor)
      else Reflect.deleteProperty(db, 'prepare')
    },
  }
}

function paired(
  operation: (context: Context) => unknown,
  options: {
    setup?: (db: NativeDatabase.Database) => void
    readonly?: boolean
    safeIntegers?: boolean
    now?: unknown
    unsafe?: boolean
  } = {},
) {
  const observations = []
  for (const original of [true, false]) {
    const created = fixture()
    let db = created.db
    const oldNow = Date.now,
      trace: string[] = [],
      events: Context['events'] = [],
      clock: Context['clock'] = {}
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
          clock.onRead?.()
          return Object.hasOwn(options, 'now') ? options.now : NOW
        },
      })
      off = subscribeDataChanges((event) => {
        trace.push('event')
        events.push({ ...event, inTransaction: db.inTransaction })
      })
      const observer = observe(db, trace)
      restore = observer.restore
      const service = original
        ? createOriginalSiteService({ getDb, nowMillis, emitDataChanged })
        : product
      const returned = operation({
        db,
        filename: created.filename,
        original,
        prepare: original ? oldPrepareSiteUpdate : prepareSiteUpdate,
        service,
        trace,
        events,
        observer,
        clock,
      })
      restore()
      const after = db.open ? snapshot(db) : 'closed'
      if (options.readonly) assert.deepEqual(after, before)
      observations.push({
        returned,
        trace,
        events,
        calls: observer.calls,
        descriptors: observer.results.map((result) => Object.getOwnPropertyDescriptors(result)),
        after,
      })
    } finally {
      restore()
      off()
      Date.now = oldNow
      closeDb()
      if (db.open) db.close()
    }
  }
  if (!options.unsafe) assert.deepEqual(observations[1], observations[0])
  return observations
}

function raw(context: Context, input: RawValues): Outcome {
  const queryStart = context.observer.queries.length,
    callStart = context.observer.calls.length,
    traceStart = context.trace.length
  const result = attempt(() => {
    const prepared = context.prepare(context.db)
    return Reflect.apply(prepared.run, prepared, [input])
  })
  assert.equal(context.observer.queries.length - queryStart, 1)
  assert.deepEqual(context.trace.slice(traceStart), ['write-prepare', 'write-run'])
  assert.equal(context.observer.calls.length - callStart, 1)
  const actual = context.observer.calls[callStart].args
  assert.equal(actual.length, 13)
  FIELDS.forEach((key, index) =>
    assert.ok(Object.is(actual[index], input[key]), `raw arg${index + 1}`),
  )
  if (result.ok) {
    assert.equal(result.value, context.observer.results[0])
    assert.equal(Object.getPrototypeOf(result.value), Object.prototype)
  } else assert.equal(result.error, context.observer.failures[0].error)
  assert.deepEqual(context.events, [])
  return result
}

function update(context: Context, id: unknown, patch: unknown): Outcome {
  const result = attempt(() => Reflect.apply(context.service.updateSite, undefined, [id, patch]))
  if (!result.ok && context.observer.failures.length)
    assert.equal(result.error, context.observer.failures.at(-1)?.error)
  return result
}

function importer(context: Context) {
  return context.original
    ? createOriginalImportCaller({ createSite: product.createSite, ...context.service })
    : confirmImportSites
}

function siteRow(db: NativeDatabase.Database, id = 'site'): Record<string, unknown> {
  const row = db
    .prepare<[string], Record<string, unknown>>('SELECT * FROM site_configs WHERE id=?')
    .get(id)
  assert.ok(row)
  return row
}

function seed(db: NativeDatabase.Database, id: unknown, builtin = 0): void {
  db.prepare(
    `INSERT INTO site_configs(id,name,domains_json,home_url,enabled,problem_url_patterns_json,
    cookie_policy,adapter,is_builtin,created_at,updated_at,deleted_at,login_url_patterns_json,login_username_selectors_json,login_password_selectors_json)
    VALUES (?,?,'[ "stored.test", 4, "" ]','https://stored.test',1,'["/problem"]','session-only','synthetic',?,11,12,NULL,'["/login"]','["#user"]','["#password"]')`,
  ).run(id, builtin ? 'Builtin' : 'Before', builtin)
}

function audit(db: NativeDatabase.Database, raise?: 'IGNORE' | 'FAIL' | 'ABORT', when = ''): void {
  db.exec(`CREATE TRIGGER proof_trigger BEFORE UPDATE ON site_configs ${when} BEGIN
    INSERT INTO proof_audit VALUES('before',NEW.name); ${raise ? `SELECT RAISE(${raise}${raise === 'IGNORE' ? '' : ", 'synthetic update refusal'"});` : ''} END`)
}

before(() => {
  assert.ok(process.versions.electron, 'Requires installed Electron/native ABI')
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
    db.exec('DELETE FROM site_configs; CREATE TABLE proof_audit(phase TEXT,value TEXT)')
    seed(db, 'site')
    seed(db, 'builtin', 1)
    db.exec(`INSERT INTO site_credentials(id,site_id,username,secret_envelope,created_at,updated_at,deleted_at)
      VALUES('credential','site','synthetic',NULL,1,1,9);
      INSERT INTO user_scripts(id,name,match_urls_json,code,created_at,updated_at,site_ids_json)
      VALUES('script','Synthetic','[]','// inert',1,1,'["site"]')`)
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
  console.log(`[EVIDENCE] Fresh native update fixtures retained without cleanup: ${run}`)
})

test('exact thirteen raw bindings/native result identity and descriptors preserve all rows and unrelated state', () => {
  for (const safeIntegers of [false, true])
    paired(
      (context) => {
        const credentials = context.db.prepare('SELECT * FROM site_credentials').all(),
          scripts = context.db.prepare('SELECT * FROM user_scripts').all()
        const result = raw(context, values())
        assert.equal(result.ok, true)
        assert.equal(context.observer.results[0].changes, 1)
        assert.equal(
          typeof context.observer.results[0].lastInsertRowid,
          safeIntegers ? 'bigint' : 'number',
        )
        const row = siteRow(context.db)
        assert.deepEqual(Object.keys(row), COLUMNS)
        assert.equal(row.name, 'Changed')
        assert.equal(row.id, 'site')
        assert.equal(row.is_builtin, safeIntegers ? 0n : 0)
        assert.equal(row.created_at, safeIntegers ? 11n : 11)
        assert.equal(row.deleted_at, null)
        assert.equal(row.updated_at, safeIntegers ? BigInt(NOW) : NOW)
        assert.deepEqual(context.db.prepare('SELECT * FROM site_credentials').all(), credentials)
        assert.deepEqual(context.db.prepare('SELECT * FROM user_scripts').all(), scripts)
        return comparable(result)
      },
      { safeIntegers },
    )
})

test('native raw scalar/container matrix retains first invalid priority, constraints, extreme times and matched Unicode IDs', () => {
  for (const field of FIELDS.filter((key) => key !== 'id')) {
    for (const value of [undefined, null, '', 0, Buffer.from('raw'), [], ['a', 'b'], {}, false]) {
      paired((context) => comparable(raw(context, values({ [field]: value }))))
    }
  }
  for (const now of [
    1.5,
    8640000000000001,
    Number.MAX_SAFE_INTEGER + 1,
    NaN,
    Infinity,
    'raw-time',
    9223372036854775807n,
    -9223372036854775808n,
    9223372036854775808n,
    new Date(0),
  ])
    paired((context) => comparable(raw(context, values({ now }))))
  for (const id of [
    '',
    ' ',
    'quoted\'"%_',
    '\0',
    '\ud800',
    '\u{1f600}',
    null,
    undefined,
    Buffer.from('id'),
  ]) {
    paired((context) => comparable(raw(context, values({ id }))), {
      setup(db) {
        seed(db, id)
      },
    })
  }
  for (const patch of [
    { name: null, domainsJson: null },
    { name: {}, now: 9223372036854775808n },
    { name: [], loginUrlPatternsJson: ['shifted', 'twice'] },
    { id: null, name: {} },
  ]) {
    paired((context) => comparable(raw(context, values(patch))))
  }
  const sentinel = new Error('first native array element')
  const name = Object.defineProperty([], 0, {
    get() {
      throw sentinel
    },
  })
  paired((context) => {
    const result = raw(context, values({ name, adapter: 9223372036854775808n }))
    assert.equal(result.ok, false)
    if (!result.ok) assert.equal(result.error, sentinel)
    return comparable(result)
  })
})

test('twelve UPDATE OF targets exclude identity/builtin/created/deleted and full65field OLD/NEW trigger audits match', () => {
  paired(
    (context) => {
      const result = raw(context, values())
      assert.deepEqual(
        context.db.prepare('SELECT phase FROM proof_audit ORDER BY phase').pluck().all(),
        [...TARGETS].sort(),
      )
      return comparable(result)
    },
    {
      setup(db) {
        for (const column of COLUMNS)
          db.exec(
            `CREATE TRIGGER of_${column} AFTER UPDATE OF ${column} ON site_configs BEGIN INSERT INTO proof_audit(phase) VALUES('${column}'); END`,
          )
      },
    },
  )
  paired(
    (context) => {
      const result = raw(context, values())
      const audits = context.db
        .prepare<[], Record<string, unknown>>('SELECT * FROM proof_all_cells ORDER BY phase')
        .all()
      assert.equal(audits.length, 2)
      for (const row of audits) {
        assert.equal(Object.keys(row).length, 65)
        assert.equal(row.old_name, 'Before')
        assert.equal(row.new_name, 'Changed')
        assert.equal(row.old_created_at, 11)
        assert.equal(row.new_created_at, 11)
        assert.equal(row.new_updated_at_type, 'integer')
        assert.equal(row.new_deleted_at_type, 'null')
        assert.equal(row.new_cookie_policy, 'changed-cookie')
        assert.equal(row.new_login_password_selectors_json, '["#p"]')
      }
      const [first, second] = audits
      assert.equal(first.phase, 'AFTER')
      assert.equal(second.phase, 'BEFORE')
      assert.deepEqual({ ...first, phase: '' }, { ...second, phase: '' })
      return comparable(result)
    },
    {
      setup(db) {
        const definitions = [
          'phase TEXT',
          ...['old', 'new'].flatMap((prefix) =>
            COLUMNS.flatMap((column) => [`${prefix}_${column}`, `${prefix}_${column}_type TEXT`]),
          ),
        ]
        db.exec(`CREATE TABLE proof_all_cells(${definitions.join(',')})`)
        for (const timing of ['BEFORE', 'AFTER']) {
          const projections = ['OLD', 'NEW'].flatMap((prefix) =>
            COLUMNS.flatMap((column) => [`${prefix}.${column}`, `typeof(${prefix}.${column})`]),
          )
          db.exec(
            `CREATE TRIGGER cells_${timing} ${timing} UPDATE ON site_configs BEGIN INSERT INTO proof_all_cells VALUES('${timing}',${projections.join(',')}); END`,
          )
        }
      },
    },
  )
})

test('full service retains current A6a mapping, empty-patch rewrite, missing short circuit and explicit undefined', () => {
  paired(
    (context) => {
      const result = update(context, 'site', {})
      assert.deepEqual(result, { ok: true, value: true })
      assert.deepEqual(context.trace, [
        'clock',
        'detail-prepare',
        'detail-get',
        'write-prepare',
        'write-run',
        'event',
      ])
      assert.equal(siteRow(context.db).domains_json, '["stored.test",""]')
      assert.equal(siteRow(context.db).enabled, 0)
      return comparable(result)
    },
    {
      setup(db) {
        db.exec(
          'UPDATE site_configs SET enabled=7,problem_url_patterns_json=\'[4,"","x","x"]\' WHERE id=\'site\'',
        )
      },
    },
  )
  paired((context) => {
    const patch = new Proxy(
      {},
      {
        ownKeys() {
          throw new Error('missing patch must remain unread')
        },
      },
    )
    const result = update(context, 'missing', patch)
    assert.deepEqual(result, { ok: true, value: false })
    assert.deepEqual(context.trace, ['clock', 'detail-prepare', 'detail-get'])
    return comparable(result)
  })
  paired((context) => {
    const result = update(context, 'site', draft({ id: 'builtin', isBuiltin: true }))
    assert.deepEqual(result, { ok: true, value: true })
    assert.equal(siteRow(context.db).name, 'Changed')
    assert.equal(siteRow(context.db).is_builtin, 0)
    assert.equal(siteRow(context.db, 'builtin').name, 'Builtin')
    return comparable(result)
  })
  for (const key of [
    'name',
    'domains',
    'homeUrl',
    'enabled',
    ...OPTIONAL,
    'cookiePolicy',
    'adapter',
  ]) {
    paired((context) => comparable(update(context, 'site', { [key]: undefined })))
  }
  for (const column of [
    'domains_json',
    'problem_url_patterns_json',
    'submit_url_patterns_json',
    'login_url_patterns_json',
    'login_username_selectors_json',
    'login_password_selectors_json',
  ]) {
    paired(
      (context) => {
        const result = update(
          context,
          'site',
          new Proxy(
            {},
            {
              ownKeys() {
                throw new Error('patch before malformed JSON')
              },
            },
          ),
        )
        assert.equal(result.ok, false)
        if (!result.ok) assert.ok(result.error instanceof SyntaxError)
        assert.equal(context.trace.includes('write-prepare'), false)
        return comparable(result)
      },
      {
        setup(db) {
          db.prepare(`UPDATE site_configs SET ${column}=? WHERE id='site'`).run('{bad')
        },
      },
    )
  }
})

test('full native spread preserves ignored keys/symbols/proxy traps, source getters once and JSON stages/shared references', () => {
  paired((context) => {
    const symbol = Symbol.for('native-update-ignored'),
      source = { ...draft() }
    Object.defineProperty(source, symbol, { enumerable: true, value: 'symbol' })
    Object.defineProperty(source, '__proto__', {
      enumerable: true,
      value: { name: 'not-a-prototype' },
    })
    const patch = new Proxy(source, {
      ownKeys(target) {
        context.trace.push('ownKeys')
        return Reflect.ownKeys(target)
      },
      getOwnPropertyDescriptor(target, key) {
        context.trace.push(`descriptor:${String(key)}`)
        return Reflect.getOwnPropertyDescriptor(target, key)
      },
      get(target, key, receiver) {
        context.trace.push(`get:${String(key)}`)
        return Reflect.get(target, key, receiver)
      },
    })
    const result = update(context, 'site', patch)
    assert.deepEqual(result, { ok: true, value: true })
    assert.ok(
      context.trace.includes('get:id') &&
        context.trace.includes('get:isBuiltin') &&
        context.trace.includes(`get:${String(symbol)}`),
    )
    assert.ok(context.trace.indexOf('get:__proto__') < context.trace.indexOf('write-prepare'))
    return comparable(result)
  })
  for (const key of ['id', 'isBuiltin', 'extra', Symbol.for('ignored')]) {
    const sentinel = new Error('ignored enumerable getter')
    paired((context) => {
      const patch = Object.defineProperty({}, key, {
        enumerable: true,
        get() {
          context.trace.push('getter')
          throw sentinel
        },
      })
      const result = update(context, 'site', patch)
      assert.equal(result.ok, false)
      if (!result.ok) assert.equal(result.error, sentinel)
      assert.equal(context.trace.includes('write-prepare'), false)
      return comparable(result)
    })
  }
  paired((context) => {
    const patch = {}
    Object.setPrototypeOf(patch, {
      get name() {
        throw new Error('inherited')
      },
    })
    Object.defineProperty(patch, 'domains', {
      get() {
        throw new Error('nonenumerable')
      },
    })
    return comparable(update(context, 'site', patch))
  })
  for (const key of OPTIONAL)
    paired((context) => {
      let reads = 0
      const result = update(context, 'site', {
        get [key]() {
          reads++
          return ['/second']
        },
      })
      assert.equal(reads, 1)
      assert.equal(result.ok, true)
      return comparable(result)
    })
  paired((context) => {
    const later = ['/before']
    const result = update(context, 'site', {
      domains: [
        {
          toJSON() {
            context.trace.push('toJSON')
            later.push('/after')
            return 'hook.test'
          },
        },
      ],
      loginPasswordSelectors: later,
    })
    assert.equal(result.ok, true)
    assert.ok(context.trace.indexOf('write-prepare') < context.trace.indexOf('toJSON'))
    assert.equal(siteRow(context.db).login_password_selectors_json, '["/before","/after"]')
    return comparable(result)
  })
  const sentinel = new Error('late JSON wins')
  paired((context) => {
    const result = update(context, 'site', {
      name: {},
      loginPasswordSelectors: {
        toJSON() {
          throw sentinel
        },
      },
    })
    assert.equal(result.ok, false)
    if (!result.ok) assert.equal(result.error, sentinel)
    assert.equal(context.trace.includes('write-prepare'), true)
    assert.equal(context.trace.includes('write-run'), false)
    return comparable(result)
  })
})

test('controlled disappearance/prepare mutation and unreadable results keep unconditional native-success events', () => {
  for (const mode of [
    'after-read',
    'before-run',
    'undefined-result',
    'throwing-result',
    'prepare-json-mutation',
  ]) {
    paired((context) => {
      const domains = ['before.test']
      if (mode === 'after-read')
        context.observer.hooks.afterDetail = () => {
          context.db.exec("DELETE FROM site_configs WHERE id='site'")
        }
      if (mode === 'before-run')
        context.observer.hooks.beforeRun = () => {
          context.db.exec("DELETE FROM site_configs WHERE id='site'")
        }
      if (mode === 'undefined-result') context.observer.hooks.transform = () => undefined
      if (mode === 'throwing-result')
        context.observer.hooks.transform = () => ({
          get changes() {
            throw new Error('changes read')
          },
          get lastInsertRowid() {
            throw new Error('rowid read')
          },
        })
      if (mode === 'prepare-json-mutation')
        context.observer.hooks.beforePrepare = () => {
          domains.push('after.test')
        }
      const result = update(context, 'site', { domains })
      assert.deepEqual(result, { ok: true, value: true })
      assert.deepEqual(context.events, [{ tables: ['sites'], inTransaction: false }])
      if (mode === 'after-read' || mode === 'before-run')
        assert.equal(context.observer.results[0].changes, 0)
      if (mode === 'prepare-json-mutation')
        assert.equal(siteRow(context.db).domains_json, '["before.test","after.test"]')
      return comparable(result)
    })
  }
})

test('native IGNORE0/FAIL/ABORT, query_only and readonly preserve errors, effects and notification boundary', () => {
  for (const raise of ['IGNORE', 'FAIL', 'ABORT'] as const)
    paired(
      (context) => {
        const result = update(context, 'site', { name: 'Changed' })
        assert.equal(result.ok, raise === 'IGNORE')
        assert.equal(
          context.db.prepare('SELECT COUNT(*) FROM proof_audit').pluck().get(),
          raise === 'ABORT' ? 0 : 1,
        )
        assert.equal(siteRow(context.db).name, 'Before')
        assert.deepEqual(
          context.events,
          raise === 'IGNORE' ? [{ tables: ['sites'], inTransaction: false }] : [],
        )
        if (raise === 'IGNORE') assert.deepEqual(result, { ok: true, value: true })
        return comparable(result)
      },
      {
        setup(db) {
          audit(db, raise)
        },
      },
    )
  for (const readonly of [false, true])
    for (const id of ['site', 'missing'])
      paired(
        (context) => {
          const result = raw(context, values({ id }))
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
                db.pragma('query_only=ON')
              },
            },
      )
})

test('actual caller commit/rollback, nested success/rollback savepoints and deferred COMMIT discard failed-scope events', () => {
  for (const mode of ['commit', 'rollback', 'nested-success', 'nested-rollback', 'deferred'])
    paired(
      (context) => {
        const marks: unknown[] = []
        const result = attempt(() =>
          withDataChangeTransaction(() =>
            context.db.transaction(() => {
              assert.deepEqual(update(context, 'site', { name: 'Outer' }), {
                ok: true,
                value: true,
              })
              if (mode.startsWith('nested')) {
                const inner = attempt(() =>
                  withDataChangeTransaction(() =>
                    context.db.transaction(() => {
                      assert.equal(update(context, 'builtin', { name: 'Inner' }).ok, true)
                      if (mode === 'nested-rollback') throw new Error('inner rollback')
                    })(),
                  ),
                )
                assert.equal(inner.ok, mode === 'nested-success')
              }
              assert.deepEqual(context.events, [])
              if (mode === 'rollback') throw new Error('outer rollback')
              if (mode === 'deferred') context.db.exec("INSERT INTO proof_child VALUES('missing')")
              marks.push({ callback: 'complete', inTransaction: context.db.inTransaction })
              return true
            })(),
          ),
        )
        assert.equal(context.db.inTransaction, false)
        const failed = mode === 'rollback' || mode === 'deferred'
        assert.equal(result.ok, !failed)
        assert.equal(siteRow(context.db).name, failed ? 'Before' : 'Outer')
        assert.equal(
          siteRow(context.db, 'builtin').name,
          mode === 'nested-success' ? 'Inner' : 'Builtin',
        )
        assert.deepEqual(
          context.events,
          failed ? [] : [{ tables: ['sites'], inTransaction: false }],
        )
        if (mode === 'deferred') {
          assert.deepEqual(marks, [{ callback: 'complete', inTransaction: true }])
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
})

test('guarded synchronous reentrant observers see each committed row before the outer return', () => {
  paired((context) => {
    const seen: unknown[] = []
    let entered = false
    const off = subscribeDataChanges(() => {
      seen.push(context.db.prepare('SELECT name FROM site_configs WHERE id=?').pluck().get('site'))
      if (!entered) {
        entered = true
        seen.push(update(context, 'site', { name: 'Reentrant' }))
      }
      throw new Error('guarded listener')
    })
    let result: Outcome
    try {
      result = update(context, 'site', { name: 'Outer' })
    } finally {
      off()
    }
    assert.deepEqual(result, { ok: true, value: true })
    assert.deepEqual(seen, ['Outer', 'Reentrant', { ok: true, value: true }])
    assert.equal(siteRow(context.db).name, 'Reentrant')
    return { result: comparable(result), seen }
  })
})

test('actual import keeps independent builtin guard, second detail, counts, missing refusal and earlier autocommit', () => {
  paired((context) => {
    const result = attempt(() =>
      Reflect.apply(importer(context), undefined, [
        [draft(), draft({ id: 'builtin', isBuiltin: false }), draft({ id: 'new' })],
        ['site', 'builtin'],
      ]),
    )
    assert.deepEqual(result, { ok: true, value: { imported: 1, overwritten: 1 } })
    const details = context.observer.calls.filter((call) => call.kind === 'detail')
    assert.deepEqual(
      details.map((call) => call.args),
      [['site'], ['site'], ['builtin']],
    )
    assert.equal(siteRow(context.db, 'builtin').name, 'Builtin')
    return comparable(result)
  })
  for (const mode of ['missing', 'ignore', 'flag2', 'partial-failure'])
    paired(
      (context) => {
        const sites =
          mode === 'partial-failure'
            ? [draft({ id: 'new' }), draft({ name: 'FAIL' }), draft({ id: 'later' })]
            : [
                draft({
                  id: mode === 'missing' ? 'missing' : mode === 'flag2' ? 'builtin' : 'site',
                }),
              ]
        const ids = mode === 'partial-failure' ? ['site'] : [sites[0].id]
        const result = attempt(() => Reflect.apply(importer(context), undefined, [sites, ids]))
        if (mode === 'partial-failure') {
          assert.equal(result.ok, false)
          assert.equal(siteRow(context.db, 'new').name, 'Changed')
          assert.equal(
            context.db.prepare("SELECT COUNT(*) FROM site_configs WHERE id='later'").pluck().get(),
            0,
          )
          assert.deepEqual(context.events, [{ tables: ['sites'], inTransaction: false }])
        } else
          assert.deepEqual(result, {
            ok: true,
            value: { imported: 0, overwritten: mode === 'missing' ? 0 : 1 },
          })
        return comparable(result)
      },
      {
        setup(db) {
          if (mode === 'ignore') audit(db, 'IGNORE')
          if (mode === 'flag2') db.exec("UPDATE site_configs SET is_builtin=2 WHERE id='builtin'")
          if (mode === 'partial-failure') audit(db, 'FAIL', "WHEN NEW.name='FAIL'")
        },
      },
    )
})

test('import does not cache changing ID getters and overwrite failures remain outside the create-only catch', () => {
  paired((context) => {
    let reads = 0
    const data = draft()
    Object.defineProperty(data, 'id', {
      enumerable: true,
      get() {
        reads++
        context.trace.push(`id:${reads}`)
        return reads === 4 ? 'builtin' : 'site'
      },
    })
    const result = attempt(() => Reflect.apply(importer(context), undefined, [[data], ['site']]))
    assert.deepEqual(result, { ok: true, value: { imported: 0, overwritten: 1 } })
    assert.equal(reads, 4)
    assert.equal(siteRow(context.db).name, 'Changed')
    assert.equal(siteRow(context.db, 'builtin').name, 'Builtin')
    return comparable(result)
  })
  for (const stage of ['includes', 'guard-id', 'spread-extra']) {
    const sentinel = new Error(stage)
    paired((context) => {
      const data = draft(),
        ids = ['site']
      if (stage === 'includes')
        ids.includes = () => {
          throw sentinel
        }
      if (stage === 'guard-id') {
        let count = 0
        Object.defineProperty(data, 'id', {
          enumerable: true,
          get() {
            if (++count === 2) throw sentinel
            return 'site'
          },
        })
      }
      if (stage === 'spread-extra')
        Object.defineProperty(data, 'extra', {
          enumerable: true,
          get() {
            throw sentinel
          },
        })
      const result = attempt(() =>
        Reflect.apply(importer(context), undefined, [[data, draft({ id: 'later' })], ids]),
      )
      assert.equal(result.ok, false)
      if (!result.ok) assert.equal(result.error, sentinel)
      assert.deepEqual(context.events, [])
      assert.equal(
        context.db.prepare("SELECT COUNT(*) FROM site_configs WHERE id='later'").pluck().get(),
        0,
      )
      return comparable(result)
    })
  }
})

test('prepared reuse, closed/readonly handles, singleton replacement and explicit alternate connections are not cached', () => {
  paired((context) => {
    const prepared = context.prepare(context.db)
    const first: NativeDatabase.RunResult = Reflect.apply(prepared.run, prepared, [values()])
    const second: NativeDatabase.RunResult = Reflect.apply(prepared.run, prepared, [
      values({ name: 'Second' }),
    ])
    assert.equal(first.changes, 1)
    assert.equal(second.changes, 1)
    context.observer.restore()
    closeDb()
    const closedPrepare = attempt(() => context.prepare(context.db)),
      closedRun = attempt(() => Reflect.apply(prepared.run, prepared, [values()]))
    assert.equal(closedPrepare.ok, false)
    assert.equal(closedRun.ok, false)
    const replacement = fixture()
    assert.equal(
      Reflect.apply(context.service.updateSite, undefined, ['site', { name: 'Replacement' }]),
      true,
    )
    const replaced = snapshot(replacement.db)
    closeDb()
    const reopened = initDbAtPath(context.filename)
    handles.add(reopened)
    assert.equal(
      Reflect.apply(context.service.updateSite, undefined, ['site', { name: 'Reopened' }]),
      true,
    )
    const alternate = new NativeDatabase(copyFixture())
    handles.add(alternate)
    try {
      alternate.pragma('foreign_keys=ON')
      const statement = context.prepare(alternate)
      Reflect.apply(statement.run, statement, [values({ name: 'Alternate' })])
      assert.equal(siteRow(reopened).name, 'Reopened')
      return {
        closedPrepare: comparable(closedPrepare),
        closedRun: comparable(closedRun),
        replaced,
        reopened: snapshot(reopened),
        alternate: snapshot(alternate),
      }
    } finally {
      alternate.close()
    }
  })
})

test('controlled singleton switches retain outer write A and independent detail B, including closed or missing A', () => {
  for (const mode of ['different', 'closed-A', 'missing-A', 'missing-B'])
    paired((context) => {
      const bPath = copyFixture()
      const initialB = new NativeDatabase(bPath)
      handles.add(initialB)
      try {
        initialB.exec(
          "UPDATE site_configs SET name='Inner',domains_json='[\"inner.test\"]' WHERE id='site'",
        )
        if (mode === 'missing-B') initialB.exec("DELETE FROM site_configs WHERE id='site'")
      } finally {
        initialB.close()
      }
      if (mode === 'missing-A') context.db.exec("DELETE FROM site_configs WHERE id='site'")
      let switched = false
      context.clock.onRead = () => {
        if (switched) return
        switched = true
        const descriptor = Object.getOwnPropertyDescriptor(context.db, 'close')
        // This labeled seam releases only the singleton reference; A stays a real native handle.
        if (mode !== 'closed-A')
          Object.defineProperty(context.db, 'close', { configurable: true, value() {} })
        try {
          closeDb()
        } finally {
          if (descriptor) Object.defineProperty(context.db, 'close', descriptor)
          else Reflect.deleteProperty(context.db, 'close')
        }
        const b = initDbAtPath(bPath)
        handles.add(b)
      }
      const result = update(context, 'site', { homeUrl: 'https://patch.test' })
      context.clock.onRead = undefined
      const b = getDb()
      if (mode === 'different') {
        assert.equal(siteRow(context.db).name, 'Inner')
        assert.equal(siteRow(b).updated_at, 12)
      }
      if (mode === 'closed-A') assert.equal(result.ok, false)
      else assert.deepEqual(result, { ok: true, value: mode !== 'missing-B' })
      if (mode === 'missing-A') assert.equal(context.observer.results[0].changes, 0)
      if (mode === 'missing-B') assert.equal(context.trace.includes('write-prepare'), false)
      return { result: comparable(result), b: snapshot(b) }
    })
})

test('six frozen030 DDL qualifications preserve exact errors and current A6a projection prerequisites', () => {
  for (const kind of [
    'default',
    'name',
    'login_url_patterns_json',
    'created-helper',
    'created-service',
    'view',
  ]) {
    const observed = paired(
      (context) => {
        const result =
          kind === 'created-service'
            ? update(context, 'site', {})
            : attempt(() => {
                const statement = context.prepare(context.db)
                return Reflect.apply(statement.run, statement, [values()])
              })
        if (kind === 'name' || kind === 'login_url_patterns_json' || kind === 'created-service') {
          assert.equal(result.ok, false)
          if (!result.ok) {
            assert.equal(result.error, context.observer.failures[0].error)
            const error = errorInfo(result.error)
            assert.ok('code' in error)
            assert.equal(error.constructor, 'SqliteError')
            assert.equal(error.code, 'SQLITE_ERROR')
            assert.equal(
              error.message,
              kind === 'created-service'
                ? 'no such column: "created_at" - should this be a string literal in single-quotes?'
                : `no such column: ${kind}`,
            )
          }
          assert.equal(context.trace.includes('write-run'), false)
        } else {
          assert.equal(result.ok, true)
          if (kind === 'default') assert.equal(siteRow(context.db).deleted_at, 73)
          if (kind === 'view') assert.equal(context.observer.results[0].changes, 0)
        }
        return comparable(result)
      },
      {
        setup(db) {
          if (kind === 'default')
            db.exec(
              'ALTER TABLE site_configs DROP COLUMN deleted_at; ALTER TABLE site_configs ADD COLUMN deleted_at INTEGER DEFAULT 73',
            )
          else if (kind.startsWith('created'))
            db.exec('ALTER TABLE site_configs DROP COLUMN created_at')
          else if (kind === 'view')
            db.exec(`ALTER TABLE site_configs RENAME TO site_storage; CREATE VIEW site_configs AS SELECT * FROM site_storage;
        CREATE TRIGGER proof_view INSTEAD OF UPDATE ON site_configs BEGIN UPDATE site_storage SET ${TARGETS.map((column) => `${column}=NEW.${column}`).join(',')} WHERE id=OLD.id; END`)
          else db.exec(`ALTER TABLE site_configs DROP COLUMN ${kind}`)
        },
      },
    )
    console.log(
      `[QUALIFIED] ${kind}: ${JSON.stringify(observed.map(({ returned, trace }) => ({ returned, trace })))}`,
    )
  }
})

function ordinary(
  db: NativeDatabase.Database,
  input: RawValues,
  builtin = false,
  encodeTime = false,
) {
  return createDrizzleClient(db)
    .update(siteConfigs)
    .set({
      name: sql`${sql.placeholder('name')}`,
      domains_json: sql`${sql.placeholder('domainsJson')}`,
      home_url: sql`${sql.placeholder('homeUrl')}`,
      enabled: sql`${sql.placeholder('enabled')}`,
      problem_url_patterns_json: sql`${sql.placeholder('problemUrlPatternsJson')}`,
      submit_url_patterns_json: sql`${sql.placeholder('submitUrlPatternsJson')}`,
      cookie_policy: sql`${sql.placeholder('cookiePolicy')}`,
      adapter: sql`${sql.placeholder('adapter')}`,
      updated_at: encodeTime ? new Date(1.5) : sql`${sql.placeholder('now')}`,
      login_url_patterns_json: sql`${sql.placeholder('loginUrlPatternsJson')}`,
      login_username_selectors_json: sql`${sql.placeholder('loginUsernameSelectorsJson')}`,
      login_password_selectors_json: sql`${sql.placeholder('loginPasswordSelectorsJson')}`,
    })
    .where(
      builtin
        ? sql`${siteConfigs.id}=${sql.placeholder('id')} and ${siteConfigs.is_builtin}=0`
        : eq(siteConfigs.id, sql.placeholder('id')),
    )
    .prepare()
    .run(input)
}

test('native unsafe container/schema-order and extra-binding witnesses use actual TEXT double conversion', () => {
  for (const mode of ['schema-order', 'extra-bind']) {
    const observed = paired(
      (context) => {
        const input =
          mode === 'schema-order'
            ? values({ loginUrlPatternsJson: [], cookiePolicy: ['L', 'C'] })
            : values({ now: [], id: [17, 'site'] })
        let result: NativeDatabase.RunResult
        if (context.original) {
          const statement = context.prepare(context.db)
          result = Reflect.apply(statement.run, statement, [input])
        } else if (mode === 'schema-order') result = ordinary(context.db, input)
        else
          result = context.db
            .prepare(ORIGINAL_UPDATE_SQL.replace('WHERE id = ?', 'WHERE ? = 1 AND id = ?'))
            .run(...FIELDS.slice(0, 12).map((key) => input[key]), 1, input.id)
        assert.equal(result.changes, !context.original && mode === 'extra-bind' ? 0 : 1)
        const row = siteRow(context.db)
        if (mode === 'schema-order') {
          assert.equal(row.cookie_policy, context.original ? 'C' : 'L')
          assert.equal(row.login_url_patterns_json, context.original ? '["#u"]' : '1768443630123.0')
        }
        return { result, row }
      },
      { unsafe: true },
    )
    assert.notDeepEqual(observed[1].returned, observed[0].returned, mode)
  }
})

test('unsafe undefined/builtin/target/changed-only/empty/changes-gate alternatives have specific state or outcome differences', () => {
  for (const mode of [
    'undefined',
    'builtin',
    'merged-id',
    'changed-only',
    'empty',
    'changes-gate',
    'date',
    'missing-key',
    'null-shortcut',
  ]) {
    const observed = paired(
      (context) => {
        let result: Outcome
        if (mode === 'merged-id' || mode === 'changed-only' || mode === 'empty') {
          const patch =
            mode === 'merged-id'
              ? draft({ id: 'builtin' })
              : mode === 'changed-only'
                ? { name: 'Changed' }
                : {}
          if (context.original) result = update(context, 'site', patch)
          else
            result = attempt(() => {
              if (mode === 'merged-id') {
                const statement = context.prepare(context.db)
                Reflect.apply(statement.run, statement, [values({ id: 'builtin' })])
              }
              if (mode === 'changed-only')
                context.db
                  .prepare("UPDATE site_configs SET name=?,updated_at=? WHERE id='site'")
                  .run('Changed', NOW)
              return true
            })
          if (mode === 'merged-id') {
            assert.equal(siteRow(context.db).name, context.original ? 'Changed' : 'Before')
            assert.equal(
              siteRow(context.db, 'builtin').name,
              context.original ? 'Builtin' : 'Changed',
            )
          } else
            assert.equal(
              siteRow(context.db).domains_json,
              context.original ? '["stored.test",""]' : '[ "stored.test", 4, "" ]',
            )
        } else
          result = attempt(() => {
            const input = values({
              id: mode === 'builtin' ? 'builtin' : mode === 'null-shortcut' ? null : 'site',
              name: mode === 'undefined' ? undefined : mode === 'null-shortcut' ? {} : 'Changed',
              now: mode === 'date' ? 1.5 : NOW,
              adapter: mode === 'missing-key' ? undefined : 'changed-adapter',
            })
            if (!context.original && mode === 'date')
              return ordinary(context.db, input, false, true)
            if (!context.original && mode === 'null-shortcut') return true
            if (!context.original && mode === 'missing-key')
              Reflect.deleteProperty(input, 'adapter')
            if (!context.original && mode === 'builtin') return ordinary(context.db, input, true)
            if (!context.original && mode === 'undefined')
              return createDrizzleClient(context.db)
                .update(siteConfigs)
                .set({ name: undefined, updated_at: sql`${NOW}` })
                .where(eq(siteConfigs.id, 'site'))
                .run()
            const statement = context.prepare(context.db),
              native: NativeDatabase.RunResult = Reflect.apply(statement.run, statement, [input])
            return mode === 'changes-gate'
              ? {
                  value: context.original || native.changes > 0,
                  topics: context.original || native.changes > 0 ? ['sites'] : [],
                }
              : native
          })
        if (mode === 'undefined') assert.equal(result.ok, !context.original)
        if (mode === 'missing-key') assert.equal(result.ok, context.original)
        if (mode === 'null-shortcut') assert.equal(result.ok, !context.original)
        if (mode === 'date') {
          assert.equal(result.ok, true)
          assert.equal(siteRow(context.db).updated_at, context.original ? 1.5 : 1)
        }
        if (mode === 'changes-gate')
          assert.deepEqual(result, {
            ok: true,
            value: { value: context.original, topics: context.original ? ['sites'] : [] },
          })
        return {
          result: comparable(result),
          row: siteRow(context.db),
          builtin: siteRow(context.db, 'builtin'),
        }
      },
      {
        unsafe: true,
        setup(db) {
          if (mode === 'changes-gate') audit(db, 'IGNORE')
        },
      },
    )
    assert.notDeepEqual(observed[1].returned, observed[0].returned, mode)
  }
})
