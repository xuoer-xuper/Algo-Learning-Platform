import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { sql } from 'drizzle-orm'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { createScript } from '../../electron/db/repositories/userScript/mutations'
import {
  prepareCreateUserScriptInsert,
  type CreateUserScriptValues,
} from '../../electron/db/repositories/userScript/create'
import type { UserScriptWriteInput } from '../../electron/db/repositories/userScript/types'
import * as changes from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import type { DataChangedPayload } from '../../src/shared/types/data'
import {
  createOldUserScriptService,
  oldPrepareCreateUserScriptInsert,
} from './user-script-create-oracle'
import { RAW_KEYS, snapshot } from './user-script-list-fixture'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const NOW = 1768443630123
const UUID = '00000000-0000-4000-8000-000000000001'
const TOPIC = { tables: ['scripts'] }
const JSON_FIELDS = [
  'include_rules_json',
  'exclude_rules_json',
  'exclude_match_rules_json',
  'grant_json',
  'connect_json',
  'antifeature_json',
] as const
const ORDER = [
  'getDb',
  'uuid',
  'clock',
  'namespace:1',
  'namespace:2',
  'identity_name:1',
  'auto_update_enabled:1',
  'prepare',
  'name:1',
  'description:1',
  'version:1',
  'match_urls_json:1',
  'include_rules_json:1',
  'exclude_rules_json:1',
  'exclude_match_rules_json:1',
  'grant_json:1',
  'connect_json:1',
  'noframes:1',
  'run_at:1',
  'update_url:1',
  'download_url:1',
  'last_install_url:1',
  'antifeature_json:1',
  'icon_url:1',
  'code:1',
  'file_path:1',
  'site_ids_json:1',
  'enabled:1',
  'run',
  'emit',
  'event:false',
]
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Scenario = {
  db: Database.Database
  create: typeof createScript
  prepare: typeof prepareCreateUserScriptInsert
  trace: string[]
  events: DataChangedPayload[]
  hit: (stage: string) => void
  failAt: (stage: string, error: unknown) => void
  replaceDb: (next: Database.Database) => void
}

afterEach(() => vi.restoreAllMocks())

function values(patch: Partial<CreateUserScriptValues> = {}): CreateUserScriptValues {
  return {
    id: UUID,
    name: 'Display',
    namespace: 'canonical',
    identityName: 'Identity',
    description: 'Description',
    version: '1.0',
    matchUrlsJson: 'unparsed match',
    includeRulesJson: '["include"]',
    excludeRulesJson: '["exclude"]',
    excludeMatchRulesJson: '["exclude-match"]',
    grantJson: '["GM_getValue"]',
    connectJson: '["example.invalid"]',
    noframes: 1,
    runAt: 'document-end',
    updateUrl: 'https://example.invalid/update',
    downloadUrl: 'https://example.invalid/download',
    lastInstallUrl: 'https://example.invalid/install',
    antifeatureJson: '["ad"]',
    iconUrl: 'https://example.invalid/icon',
    code: '/* synthetic */',
    filePath: '/synthetic/file.js',
    siteIdsJson: 'unparsed site ids',
    enabled: 1,
    autoUpdateEnabled: 1,
    now: NOW,
    ...patch,
  }
}

function draft(patch: Partial<UserScriptWriteInput> = {}): UserScriptWriteInput {
  return {
    name: 'Display',
    description: 'Description',
    version: '1.0',
    match_urls_json: 'unparsed match',
    code: '/* synthetic */',
    file_path: '/synthetic/file.js',
    site_ids_json: 'unparsed site ids',
    enabled: true,
    ...patch,
  }
}

function full(patch: Partial<UserScriptWriteInput> = {}): UserScriptWriteInput {
  return draft({
    namespace: 'canonical',
    identity_name: 'Identity',
    auto_update_enabled: true,
    include_rules_json: '["include"]',
    exclude_rules_json: '["exclude"]',
    exclude_match_rules_json: '["exclude-match"]',
    grant_json: '["GM_getValue"]',
    connect_json: '["example.invalid"]',
    noframes: true,
    run_at: 'document-end',
    update_url: 'https://example.invalid/update',
    download_url: 'https://example.invalid/download',
    last_install_url: 'https://example.invalid/install',
    antifeature_json: '["ad"]',
    icon_url: 'https://example.invalid/icon',
    ...patch,
  })
}

function vector(input: CreateUserScriptValues): unknown[] {
  return [
    input.id,
    input.name,
    input.namespace,
    input.identityName,
    input.description,
    input.version,
    input.matchUrlsJson,
    input.includeRulesJson,
    input.excludeRulesJson,
    input.excludeMatchRulesJson,
    input.grantJson,
    input.connectJson,
    input.noframes,
    input.runAt,
    input.updateUrl,
    input.downloadUrl,
    input.lastInstallUrl,
    input.antifeatureJson,
    input.iconUrl,
    input.code,
    input.filePath,
    input.siteIdsJson,
    input.enabled,
    input.autoUpdateEnabled,
    input.now,
    input.now,
  ]
}

function initialize(): Database.Database {
  const db = new Database(':memory:')
  db.exec(baseline)
  db.pragma('foreign_keys = ON')
  return db
}

function attempt(run: () => unknown): Outcome {
  try {
    return { ok: true, value: run() }
  } catch (error) {
    if (
      error instanceof assert.AssertionError ||
      (error instanceof Error && error.name === 'AssertionError')
    )
      throw error
    return { ok: false, error }
  }
}

function comparable(result: Outcome) {
  if (result.ok || !(result.error instanceof Error)) return result
  return {
    ok: false,
    error: {
      constructor: result.error.constructor.name,
      name: result.error.name,
      message: result.error.message,
      ...('code' in result.error ? { code: result.error.code } : {}),
    },
  }
}

function storage(db: Database.Database) {
  return db
    .prepare(
      `SELECT ${RAW_KEYS.map((key) => `typeof(${key}) AS ${key}`).join(',')} FROM user_scripts`,
    )
    .all()
}

function compare(run: (scenario: Scenario) => unknown): void {
  const observations = []
  for (const original of [true, false]) {
    const db = initialize()
    const handles = new Set([db])
    let current = db
    let fault: { stage: string; error: unknown } | undefined
    const trace: string[] = []
    const events: DataChangedPayload[] = []
    const hit = (stage: string) => {
      trace.push(stage)
      if (stage === fault?.stage) throw fault.error
    }
    const provider = vi.spyOn(connection, 'getDb').mockImplementation(() => {
      hit('getDb')
      return current
    })
    const uuid = vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
      hit('uuid')
      return UUID
    })
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
      hit('clock')
      return NOW
    })
    const originalEmit = changes.emitDataChanged
    const emit = vi.spyOn(changes, 'emitDataChanged').mockImplementation((tables) => {
      hit('emit')
      originalEmit(tables)
    })
    const off = changes.subscribeDataChanges((payload) => {
      events.push(payload)
      trace.push(`event:${current.inTransaction}`)
    })
    const create = original
      ? createOldUserScriptService({
          getDb: connection.getDb,
          crypto,
          nowMillis,
          emitDataChanged: changes.emitDataChanged,
        })
      : createScript
    try {
      const result = run({
        db,
        create,
        prepare: original ? oldPrepareCreateUserScriptInsert : prepareCreateUserScriptInsert,
        trace,
        events,
        hit,
        failAt(stage, error) {
          fault = { stage, error }
        },
        replaceDb(next) {
          current = next
          handles.add(next)
        },
      })
      observations.push({
        result,
        trace,
        events,
        states: [...handles].map((handle) =>
          handle.open ? { state: snapshot(handle), storage: storage(handle) } : 'closed',
        ),
      })
    } finally {
      off()
      emit.mockRestore()
      clock.mockRestore()
      uuid.mockRestore()
      provider.mockRestore()
      for (const handle of handles) if (handle.open) handle.close()
    }
  }
  expect(observations[1]).toEqual(observations[0])
}

function track(
  db: Database.Database,
  hit: Scenario['hit'],
  options: {
    afterPrepare?: () => void
    transform?: (native: Database.RunResult) => unknown
    controlledRun?: boolean
  } = {},
) {
  const queries: string[] = []
  const bindings: unknown[][] = []
  const results: unknown[] = []
  const restores: (() => void)[] = []
  let thrown: unknown
  const prepare = db.prepare.bind(db)
  const spy = vi.spyOn(db, 'prepare').mockImplementation((query) => {
    if (!/^\s*(?:insert into user_scripts|with ["`]?user_script_create_values)/i.test(query))
      return prepare(query)
    queries.push(query)
    try {
      hit('prepare')
      const stmt = prepare(query)
      const originalRun = stmt.run
      options.afterPrepare?.()
      Object.defineProperty(stmt, 'run', {
        configurable: true,
        value: (...args: unknown[]) => {
          bindings.push(args)
          try {
            hit('run')
            const native: Database.RunResult = options.controlledRun
              ? { changes: 0, lastInsertRowid: 0 }
              : Reflect.apply(originalRun, stmt, args)
            const result = options.transform ? options.transform(native) : native
            results.push(result)
            return result
          } catch (error) {
            thrown = error
            throw error
          }
        },
      })
      restores.push(() => Object.defineProperty(stmt, 'run', { value: originalRun }))
      return stmt
    } catch (error) {
      thrown = error
      throw error
    }
  })
  return {
    queries,
    bindings,
    results,
    thrown: () => thrown,
    restore() {
      spy.mockRestore()
      for (const restore of restores) restore()
    },
  }
}

function assertVector(tracking: ReturnType<typeof track>, expected: unknown[]) {
  expect(tracking.queries).toHaveLength(1)
  expect(tracking.queries[0]?.match(/\?/g)).toHaveLength(26)
  expect(tracking.bindings).toHaveLength(1)
  expect(tracking.bindings[0]).toHaveLength(26)
  expected.forEach((value, index) =>
    expect(Object.is(tracking.bindings[0]?.[index], value)).toBe(true),
  )
}

function trackedInput(
  hit: Scenario['hit'],
  value?: (key: string, count: number, original: unknown) => unknown,
): UserScriptWriteInput {
  const input = full()
  for (const [key, original] of Object.entries(full())) {
    let count = 0
    Object.defineProperty(input, key, {
      configurable: true,
      enumerable: true,
      get() {
        hit(`${key}:${++count}`)
        return value ? value(key, count, original) : original
      },
    })
  }
  return input
}

function call(create: typeof createScript, data: unknown): unknown {
  return Reflect.apply(create, undefined, [data])
}

// Node-hosted behavior and explicitly labeled native-call seams. The dedicated
// Electron suite separately verifies the installed better-sqlite3 ABI.
describe('user-script create wrapper against the independent original', () => {
  it('keeps the unchanged public input and exact internal native-result contracts', () => {
    expectTypeOf(createScript).toEqualTypeOf<(data: UserScriptWriteInput) => string>()
    expectTypeOf(prepareCreateUserScriptInsert).toEqualTypeOf<
      (db: Database.Database) => { run(values: CreateUserScriptValues): Database.RunResult }
    >()
  })

  it('inserts all27 fields and storage classes with one raw26 vector and one event', () => {
    compare(({ db, create, hit, trace, events }) => {
      const tracking = track(db, hit)
      try {
        expect(create(full())).toBe(UUID)
        assertVector(tracking, vector(values()))
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(['getDb', 'uuid', 'clock', 'prepare', 'run', 'emit', 'event:false'])
      expect(events).toEqual([TOPIC])
      const row = db.prepare('SELECT * FROM user_scripts').get()
      expect(row).toEqual({
        id: UUID,
        name: 'Display',
        description: 'Description',
        version: '1.0',
        match_urls_json: 'unparsed match',
        code: '/* synthetic */',
        enabled: 1,
        created_at: NOW,
        updated_at: NOW,
        file_path: '/synthetic/file.js',
        site_ids_json: 'unparsed site ids',
        deleted_at: null,
        namespace: 'canonical',
        identity_name: 'Identity',
        auto_update_enabled: 1,
        include_rules_json: '["include"]',
        exclude_rules_json: '["exclude"]',
        exclude_match_rules_json: '["exclude-match"]',
        grant_json: '["GM_getValue"]',
        connect_json: '["example.invalid"]',
        noframes: 1,
        run_at: 'document-end',
        update_url: 'https://example.invalid/update',
        download_url: 'https://example.invalid/download',
        last_install_url: 'https://example.invalid/install',
        antifeature_json: '["ad"]',
        icon_url: 'https://example.invalid/icon',
      })
      assert.ok(row && typeof row === 'object')
      expect(Object.keys(row)).toEqual(RAW_KEYS)
      expect(storage(db)).toEqual([
        Object.fromEntries(
          RAW_KEYS.map((key) => [
            key,
            key === 'deleted_at'
              ? 'null'
              : ['enabled', 'created_at', 'updated_at', 'auto_update_enabled', 'noframes'].includes(
                    key,
                  )
                ? 'integer'
                : 'text',
          ]),
        ),
      ])
    })
  })

  it('keeps the minimum local defaults, including explicit NULL overriding site_ids default', () => {
    compare(({ db, create, hit }) => {
      const tracking = track(db, hit)
      try {
        expect(
          create(
            draft({
              description: null,
              version: null,
              file_path: '',
              site_ids_json: '',
              enabled: false,
            }),
          ),
        ).toBe(UUID)
        assertVector(
          tracking,
          vector(
            values({
              namespace: `local:${UUID}`,
              identityName: 'Display',
              description: null,
              version: null,
              includeRulesJson: '[]',
              excludeRulesJson: '[]',
              excludeMatchRulesJson: '[]',
              grantJson: '[]',
              connectJson: '[]',
              noframes: 0,
              runAt: 'document-idle',
              updateUrl: null,
              downloadUrl: null,
              lastInstallUrl: null,
              antifeatureJson: '[]',
              iconUrl: null,
              filePath: null,
              siteIdsJson: null,
              enabled: 0,
              autoUpdateEnabled: 0,
            }),
          ),
        )
      } finally {
        tracking.restore()
      }
      expect(
        db
          .prepare(
            'SELECT namespace,identity_name,site_ids_json,auto_update_enabled FROM user_scripts',
          )
          .get(),
      ).toEqual({
        namespace: `local:${UUID}`,
        identity_name: 'Display',
        site_ids_json: null,
        auto_update_enabled: 0,
      })
    })
  })

  it('keeps the complete getter order around eager native prepare', () => {
    compare(({ db, create, hit, trace }) => {
      const tracking = track(db, hit)
      try {
        expect(create(trackedInput(hit))).toBe(UUID)
        assertVector(tracking, vector(values()))
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(ORDER)
    })
  })

  it.each(ORDER.filter((stage) => stage !== 'event:false'))(
    'preserves error identity at %s',
    (stage) => {
      const error = new Error(`stage:${stage}`)
      compare(({ db, create, hit, failAt, trace, events }) => {
        failAt(stage, error)
        const tracking = track(db, hit)
        let outcome: Outcome
        try {
          outcome = attempt(() => create(trackedInput(hit)))
        } finally {
          tracking.restore()
        }
        assert.ok(!outcome.ok)
        expect(outcome.error).toBe(error)
        expect(trace).toEqual(ORDER.slice(0, ORDER.indexOf(stage) + 1))
        expect(events).toEqual([])
        expect(db.prepare('SELECT count(*) count FROM user_scripts').get()).toEqual({
          count: stage === 'emit' ? 1 : 0,
        })
        return comparable(outcome)
      })
    },
  )

  it.each([null, undefined])(
    'acquires connection, UUID and clock before nullish input %s fails',
    (input) => {
      compare(({ create, trace, events }) => {
        const result = attempt(() => call(create, input))
        expect(result.ok).toBe(false)
        expect(trace).toEqual(['getDb', 'uuid', 'clock'])
        expect(events).toEqual([])
        return comparable(result)
      })
    },
  )

  it.each([undefined, null, '', 'local:copy', 'Local:case', 'canonical'])(
    'keeps namespace %j and its default auto-update policy',
    (namespace) => {
      compare(({ db, create }) => {
        expect(create(draft({ namespace }))).toBe(UUID)
        expect(db.prepare('SELECT namespace,auto_update_enabled FROM user_scripts').get()).toEqual({
          namespace: namespace === undefined ? `local:${UUID}` : namespace,
          auto_update_enabled:
            namespace === undefined || namespace?.startsWith('local:') === true ? 0 : 1,
        })
      })
    },
  )

  it.each([false, 0, '', null, undefined, true, [], {}, 'false'])(
    'retains truthy flags and nullish override semantics for diagnostic value %#',
    (flag) => {
      compare(({ db, create }) => {
        expect(
          call(create, { ...full(), noframes: flag, enabled: flag, auto_update_enabled: flag }),
        ).toBe(UUID)
        expect(
          db.prepare('SELECT noframes,enabled,auto_update_enabled FROM user_scripts').get(),
        ).toEqual({
          noframes: flag ? 1 : 0,
          enabled: flag ? 1 : 0,
          auto_update_enabled: flag == null || flag ? 1 : 0,
        })
      })
    },
  )

  it.each([null, undefined])('retains nullish optional metadata defaults for %s', (value) => {
    compare(({ db, create }) => {
      const input = {
        ...full(),
        ...Object.fromEntries(JSON_FIELDS.map((field) => [field, value])),
        run_at: value,
        update_url: value,
        download_url: value,
        last_install_url: value,
        icon_url: value,
      }
      expect(call(create, input)).toBe(UUID)
      expect(
        db
          .prepare(
            `SELECT ${JSON_FIELDS.join(',')},run_at,update_url,download_url,last_install_url,icon_url FROM user_scripts`,
          )
          .get(),
      ).toEqual({
        ...Object.fromEntries(JSON_FIELDS.map((field) => [field, '[]'])),
        run_at: 'document-idle',
        update_url: null,
        download_url: null,
        last_install_url: null,
        icon_url: null,
      })
    })
  })

  it.each(JSON_FIELDS)(
    'passes empty %s to the existing CHECK instead of falsey-defaulting it',
    (field) => {
      compare(({ db, create, events }) => {
        const result = attempt(() => create(full({ [field]: '' })))
        assert.ok(!result.ok)
        expect(result.error).toHaveProperty('code', 'SQLITE_CONSTRAINT_CHECK')
        expect(events).toEqual([])
        expect(db.prepare('SELECT * FROM user_scripts').all()).toEqual([])
        return comparable(result)
      })
    },
  )

  it('retains empty URL/run-at strings, unparsed required JSON and falsey file/site conversion', () => {
    compare(({ db, create }) => {
      expect(
        create(
          full({
            run_at: '',
            update_url: '',
            download_url: '',
            last_install_url: '',
            icon_url: '',
            file_path: '',
            site_ids_json: '',
          }),
        ),
      ).toBe(UUID)
      expect(
        db
          .prepare(
            'SELECT run_at,update_url,download_url,last_install_url,icon_url,file_path,site_ids_json,match_urls_json FROM user_scripts',
          )
          .get(),
      ).toEqual({
        run_at: '',
        update_url: '',
        download_url: '',
        last_install_url: '',
        icon_url: '',
        file_path: null,
        site_ids_json: null,
        match_urls_json: 'unparsed match',
      })
    })
  })

  it.each(['first-undefined', 'second-undefined'] as const)(
    'preserves %s namespace reads',
    (mode) => {
      compare(({ db, create, hit, trace }) => {
        const input = trackedInput(hit, (key, count, value) => {
          if (key === 'namespace')
            return mode === 'first-undefined' || count === 2 ? undefined : 'first'
          return key === 'auto_update_enabled' ? undefined : value
        })
        const tracking = track(db, hit)
        try {
          expect(create(input)).toBe(UUID)
          expect(tracking.bindings[0]?.[2]).toBe(
            mode === 'first-undefined' ? `local:${UUID}` : undefined,
          )
          expect(tracking.bindings[0]?.[23]).toBe(mode === 'first-undefined' ? 0 : 1)
        } finally {
          tracking.restore()
        }
        expect(trace.filter((stage) => stage.startsWith('namespace:'))).toEqual(
          mode === 'first-undefined' ? ['namespace:1'] : ['namespace:1', 'namespace:2'],
        )
      })
    },
  )

  it('reads fallback identity before prepare and distinct display name afterwards', () => {
    compare(({ db, create, hit, trace }) => {
      const input = trackedInput(hit, (key, count, value) =>
        key === 'identity_name'
          ? undefined
          : key === 'name'
            ? count === 1
              ? 'IdentityEarly'
              : 'DisplayLate'
            : value,
      )
      const tracking = track(db, hit)
      try {
        expect(create(input)).toBe(UUID)
        expect(tracking.bindings[0]?.[1]).toBe('DisplayLate')
        expect(tracking.bindings[0]?.[3]).toBe('IdentityEarly')
      } finally {
        tracking.restore()
      }
      expect(trace.indexOf('name:1')).toBeLessThan(trace.indexOf('prepare'))
      expect(trace.indexOf('name:2')).toBeGreaterThan(trace.indexOf('prepare'))
    })
  })

  it.each([true, false, 1, 0, undefined])(
    'controlled bind seam retains exact true startsWith result %#',
    (returned) => {
      compare(({ db, create, hit, trace }) => {
        const receivers: unknown[] = []
        const argumentsSeen: unknown[] = []
        const namespace = {
          get startsWith() {
            hit('startsWith:get')
            return function (this: unknown, prefix: unknown) {
              hit('startsWith:call')
              receivers.push(this)
              argumentsSeen.push(prefix)
              return returned
            }
          },
        }
        const tracking = track(db, hit, { controlledRun: true })
        try {
          expect(
            create(
              trackedInput(hit, (key, _count, value) =>
                key === 'namespace' ? namespace : key === 'auto_update_enabled' ? undefined : value,
              ),
            ),
          ).toBe(UUID)
          expect(tracking.bindings[0]?.[2]).toBe(namespace)
          expect(tracking.bindings[0]?.[23]).toBe(returned === true ? 0 : 1)
        } finally {
          tracking.restore()
        }
        expect(receivers).toEqual([namespace])
        expect(receivers[0]).toBe(namespace)
        expect(argumentsSeen).toEqual(['local:'])
        expect(trace.indexOf('startsWith:call')).toBeLessThan(trace.indexOf('prepare'))
      })
    },
  )

  it('controlled bind seam bypasses namespace method for non-nullish override', () => {
    compare(({ db, create, hit }) => {
      const namespace = {
        get startsWith() {
          throw new Error('override must bypass method')
        },
      }
      const tracking = track(db, hit, { controlledRun: true })
      try {
        expect(call(create, { ...full(), namespace, auto_update_enabled: false })).toBe(UUID)
        expect(tracking.bindings[0]?.[23]).toBe(0)
      } finally {
        tracking.restore()
      }
    })
  })

  it.each(['startsWith:get', 'startsWith:call'])('retains %s failure before prepare', (stage) => {
    const error = new Error(stage)
    compare(({ db, create, hit, failAt, trace, events }) => {
      failAt(stage, error)
      const namespace = {
        get startsWith() {
          hit('startsWith:get')
          return () => {
            hit('startsWith:call')
            return true
          }
        },
      }
      const tracking = track(db, hit)
      try {
        const result = attempt(() =>
          call(create, { ...full(), namespace, auto_update_enabled: undefined }),
        )
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
      } finally {
        tracking.restore()
      }
      expect(trace.includes('prepare')).toBe(false)
      expect(events).toEqual([])
    })
  })

  it('finishes late input evaluation before rejecting an earlier invalid native argument', () => {
    const error = new Error('late code getter')
    compare(({ db, create, hit, failAt, trace, events }) => {
      failAt('code:1', error)
      const tracking = track(db, hit)
      try {
        const result = attempt(() =>
          create(
            trackedInput(hit, (key, _count, value) =>
              key === 'description' ? Symbol('invalid bind') : value,
            ),
          ),
        )
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
        expect(tracking.bindings).toEqual([])
      } finally {
        tracking.restore()
      }
      expect(trace.includes('prepare')).toBe(true)
      expect(events).toEqual([])
    })
  })

  it('observes preparation-side changes and performs no input reads after its event', () => {
    compare(({ db, create, hit }) => {
      const input = full()
      const tracking = track(db, hit, {
        afterPrepare() {
          input.name = 'after prepare'
        },
      })
      let listeners = 0
      const off = changes.subscribeDataChanges(() => {
        listeners++
        for (const key of Object.keys(input))
          Object.defineProperty(input, key, {
            get() {
              throw new Error('late input read')
            },
          })
      })
      try {
        expect(create(input)).toBe(UUID)
      } finally {
        off()
        tracking.restore()
      }
      expect(listeners).toBe(1)
      expect(db.prepare('SELECT name FROM user_scripts').get()).toEqual({ name: 'after prepare' })
    })
  })

  it.each(['undefined', 'poisoned'] as const)(
    'ignores the entire controlled %s native result',
    (mode) => {
      compare(({ db, create, hit, events }) => {
        const tracking = track(db, hit, {
          transform: () =>
            mode === 'undefined'
              ? undefined
              : {
                  get changes() {
                    throw new Error('unexpected changes')
                  },
                  get lastInsertRowid() {
                    throw new Error('unexpected rowid')
                  },
                },
        })
        try {
          expect(create(full())).toBe(UUID)
        } finally {
          tracking.restore()
        }
        expect(events).toEqual([TOPIC])
        expect(db.prepare('SELECT id FROM user_scripts').get()).toEqual({ id: UUID })
      })
    },
  )
})

describe('user-script create helper raw native contract', () => {
  it.each([false, true])('returns exact native object/descriptors with safeIntegers=%s', (safe) => {
    compare(({ db, prepare, hit, trace, events }) => {
      db.defaultSafeIntegers(safe)
      const tracking = track(db, hit)
      try {
        const prepared = prepare(db)
        expect(trace).toEqual(['prepare'])
        const result = prepared.run(values())
        expect(result).toBe(tracking.results[0])
        expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
        expect(result.lastInsertRowid).toBe(safe ? 1n : 1)
        assertVector(tracking, vector(values()))
        prepared.run(values({ id: 'second', identityName: 'Second' }))
        expect(tracking.queries).toHaveLength(1)
        expect(tracking.bindings).toHaveLength(2)
        expect(events).toEqual([])
        return Object.getOwnPropertyDescriptors(result)
      } finally {
        tracking.restore()
      }
    })
  })

  it('returns controlled result prototype/descriptors without observing either field', () => {
    const prototype = { marker: 'native prototype' }
    compare(({ db, prepare, hit }) => {
      let reads = 0
      const tracking = track(db, hit, {
        transform(result) {
          Object.setPrototypeOf(result, prototype)
          Object.defineProperty(result, 'private', { value: 23, enumerable: false })
          return new Proxy(result, {
            get(target, key, receiver) {
              if (key === 'changes' || key === 'lastInsertRowid') {
                reads++
                throw new Error('result field read')
              }
              return Reflect.get(target, key, receiver)
            },
          })
        },
      })
      try {
        const result = prepare(db).run(values())
        expect(result).toBe(tracking.results[0])
        expect(Object.getPrototypeOf(result)).toBe(prototype)
        expect(Object.getOwnPropertyDescriptor(result, 'private')).toEqual({
          value: 23,
          writable: false,
          enumerable: false,
          configurable: false,
        })
        expect(reads).toBe(0)
      } finally {
        tracking.restore()
      }
    })
  })

  it.each([
    0,
    -1,
    1.25,
    Number.MAX_SAFE_INTEGER + 1,
    'raw-time',
    Buffer.from('clock'),
    null,
    undefined,
  ])('forwards captured clock %# twice without Date encoding or defaults', (now) => {
    compare(({ db, prepare, hit, events }) => {
      const tracking = track(db, hit)
      let result: Outcome
      try {
        const prepared = prepare(db)
        result = attempt(() => Reflect.apply(prepared.run, prepared, [{ ...values(), now }]))
        const expected = vector(values())
        expected[24] = now
        expected[25] = now
        assertVector(tracking, expected)
      } finally {
        tracking.restore()
      }
      expect(result.ok).toBe(now !== null && now !== undefined)
      expect(events).toEqual([])
      return comparable(result)
    })
  })

  it('preserves the same raw container reference at both captured clock positions', () => {
    compare(({ db, prepare, hit }) => {
      const now: unknown[] = []
      const tracking = track(db, hit, { controlledRun: true })
      try {
        const prepared = prepare(db)
        Reflect.apply(prepared.run, prepared, [{ ...values(), now }])
        const expected = vector(values())
        expected[24] = now
        expected[25] = now
        assertVector(tracking, expected)
      } finally {
        tracking.restore()
      }
    })
  })

  it.each(['prepare', 'run'])('passes through %s error identity', (stage) => {
    const error = new Error(stage)
    compare(({ db, prepare, hit, failAt, trace }) => {
      failAt(stage, error)
      const tracking = track(db, hit)
      try {
        const result = attempt(() => prepare(db).run(values()))
        assert.ok(!result.ok)
        expect(result.error).toBe(error)
        expect(tracking.thrown()).toBe(error)
      } finally {
        tracking.restore()
      }
      expect(trace).toEqual(stage === 'prepare' ? ['prepare'] : ['prepare', 'run'])
    })
  })

  it('uses only supplied handles, and creation reacquires the replacement after close', () => {
    compare(({ db, prepare, create, replaceDb, trace }) => {
      const forbidden = [
        'exec',
        'pragma',
        'transaction',
        'close',
        'function',
        'aggregate',
        'loadExtension',
      ] as const
      const spies = forbidden.map((name) =>
        vi.spyOn(db, name).mockImplementation(() => {
          throw new Error(`helper called ${name}`)
        }),
      )
      try {
        expect(prepare(db).run(values()).changes).toBe(1)
        expect(trace).toEqual([])
      } finally {
        for (const spy of spies) spy.mockRestore()
      }
      const prepared = prepare(db)
      db.close()
      const closed = attempt(() => prepared.run(values({ id: 'closed' })))
      expect(closed.ok).toBe(false)
      const next = initialize()
      replaceDb(next)
      expect(create(full())).toBe(UUID)
      expect(next.prepare('SELECT id FROM user_scripts').get()).toEqual({ id: UUID })
      return comparable(closed)
    })
  })
})

describe('user-script create event and transaction behavior', () => {
  it.each(['IGNORE', 'FAIL', 'ABORT'])('retains %s partial effects and event decision', (mode) => {
    compare(({ db, create, events }) => {
      db.exec(`CREATE TABLE proof_audit(phase TEXT);
        CREATE TRIGGER proof_before BEFORE INSERT ON user_scripts BEGIN
        INSERT INTO proof_audit VALUES ('attempt');
        SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'create sentinel'"}); END`)
      const result = attempt(() => create(full()))
      expect(result.ok).toBe(mode === 'IGNORE')
      if (result.ok) expect(result.value).toBe(UUID)
      expect(events).toEqual(mode === 'IGNORE' ? [TOPIC] : [])
      expect(db.prepare('SELECT * FROM user_scripts').all()).toEqual([])
      expect(db.prepare('SELECT * FROM proof_audit').all()).toEqual(
        mode === 'ABORT' ? [] : [{ phase: 'attempt' }],
      )
      return comparable(result)
    })
  })

  it.each(['modify', 'delete'])(
    'keeps captured UUID/event after an AFTER trigger can %s its row',
    (mode) => {
      compare(({ db, create, events }) => {
        db.exec(
          `CREATE TRIGGER proof_after AFTER INSERT ON user_scripts BEGIN ${mode === 'modify' ? "UPDATE user_scripts SET id='trigger-id',name='trigger-name',updated_at=0 WHERE id=NEW.id" : 'DELETE FROM user_scripts WHERE id=NEW.id'}; END`,
        )
        expect(create(full())).toBe(UUID)
        expect(events).toEqual([TOPIC])
        expect(db.prepare('SELECT id,name,updated_at FROM user_scripts').all()).toEqual(
          mode === 'modify' ? [{ id: 'trigger-id', name: 'trigger-name', updated_at: 0 }] : [],
        )
      })
    },
  )

  it.each(['commit', 'rollback', 'failed-commit'])('keeps the scope outside actual %s', (mode) => {
    compare(({ db, create, events }) => {
      db.exec(
        'CREATE TABLE proof_parent(id TEXT PRIMARY KEY); CREATE TABLE proof_child(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED)',
      )
      let callbackFinished = false
      const result = attempt(() =>
        changes.withDataChangeTransaction(() =>
          db.transaction(() => {
            create(full())
            expect(events).toEqual([])
            if (mode === 'rollback') throw new Error('rollback sentinel')
            if (mode === 'failed-commit') db.exec("INSERT INTO proof_child VALUES ('missing')")
            callbackFinished = true
          })(),
        ),
      )
      expect(callbackFinished).toBe(mode !== 'rollback')
      expect(result.ok).toBe(mode === 'commit')
      expect(events).toEqual(mode === 'commit' ? [TOPIC] : [])
      expect(db.prepare('SELECT id FROM user_scripts').all()).toEqual(
        mode === 'commit' ? [{ id: UUID }] : [],
      )
      expect(db.inTransaction).toBe(false)
      if (mode === 'failed-commit') {
        assert.ok(!result.ok)
        expect(result.error).toHaveProperty('code', 'SQLITE_CONSTRAINT_FOREIGNKEY')
      }
      return comparable(result)
    })
  })

  it('discards failed inner scripts topic when outer only emits a different topic', () => {
    compare(({ db, create, events }) => {
      changes.withDataChangeTransaction(() =>
        db.transaction(() => {
          const inner = attempt(() =>
            changes.withDataChangeTransaction(() =>
              db.transaction(() => {
                create(full())
                throw new Error('inner rollback')
              })(),
            ),
          )
          expect(inner.ok).toBe(false)
          expect(events).toEqual([])
          changes.emitDataChanged(['sites'])
        })(),
      )
      expect(events).toEqual([{ tables: ['sites'] }])
      expect(db.prepare('SELECT * FROM user_scripts').all()).toEqual([])
    })
  })

  it('merges a successful nested scripts topic only after the outer commit', () => {
    compare(({ db, create, events }) => {
      changes.withDataChangeTransaction(() =>
        db.transaction(() => {
          changes.emitDataChanged(['sites'])
          changes.withDataChangeTransaction(() => db.transaction(() => create(full()))())
          expect(events).toEqual([])
        })(),
      )
      expect(events).toEqual([{ tables: ['sites', 'scripts'] }])
      expect(db.prepare('SELECT id FROM user_scripts').all()).toEqual([{ id: UUID }])
    })
  })

  it('captures guarded-listener observations outside the listener and isolates throwing listeners', () => {
    compare(({ db, create, events }) => {
      const seen: unknown[] = []
      const off = changes.subscribeDataChanges(() => {
        seen.push({
          inTransaction: db.inTransaction,
          rows: db.prepare('SELECT id FROM user_scripts ORDER BY id').all(),
        })
        if (seen.length === 1) {
          db.prepare('DELETE FROM user_scripts').run()
          create(full({ identity_name: 'Reentrant' }))
        }
      })
      let failedListeners = 0
      const throwing = changes.subscribeDataChanges(() => {
        failedListeners++
        throw new Error('listener failure')
      })
      try {
        expect(create(full())).toBe(UUID)
      } finally {
        throwing()
        off()
      }
      expect(seen).toEqual([
        { inTransaction: false, rows: [{ id: UUID }] },
        { inTransaction: false, rows: [{ id: UUID }] },
      ])
      expect(failedListeners).toBe(2)
      expect(events).toEqual([TOPIC, TOPIC])
      expect(db.prepare('SELECT identity_name FROM user_scripts').get()).toEqual({
        identity_name: 'Reentrant',
      })
    })
  })

  it('retains earlier committed write/event after duplicate and query_only failures', () => {
    compare(({ db, create, events }) => {
      expect(create(full())).toBe(UUID)
      const duplicate = attempt(() => create(full({ name: 'must not replace' })))
      db.pragma('query_only=ON')
      const readOnly = attempt(() => create(full()))
      expect(duplicate.ok).toBe(false)
      expect(readOnly.ok).toBe(false)
      expect(events).toEqual([TOPIC])
      expect(db.prepare('SELECT name FROM user_scripts').get()).toEqual({ name: 'Display' })
      return [comparable(duplicate), comparable(readOnly)]
    })
  })
})

function ordinary(db: Database.Database, input: unknown, dateEncoded = false) {
  const prepared = createDrizzleClient(db)
    .insert(userScripts)
    .values({
      id: sql`${sql.placeholder('id')}`,
      name: sql`${sql.placeholder('name')}`,
      namespace: sql`${sql.placeholder('namespace')}`,
      identity_name: sql`${sql.placeholder('identityName')}`,
      description: sql`${sql.placeholder('description')}`,
      version: sql`${sql.placeholder('version')}`,
      match_urls_json: sql`${sql.placeholder('matchUrlsJson')}`,
      include_rules_json: sql`${sql.placeholder('includeRulesJson')}`,
      exclude_rules_json: sql`${sql.placeholder('excludeRulesJson')}`,
      exclude_match_rules_json: sql`${sql.placeholder('excludeMatchRulesJson')}`,
      grant_json: sql`${sql.placeholder('grantJson')}`,
      connect_json: sql`${sql.placeholder('connectJson')}`,
      noframes: sql`${sql.placeholder('noframes')}`,
      run_at: sql`${sql.placeholder('runAt')}`,
      update_url: sql`${sql.placeholder('updateUrl')}`,
      download_url: sql`${sql.placeholder('downloadUrl')}`,
      last_install_url: sql`${sql.placeholder('lastInstallUrl')}`,
      antifeature_json: sql`${sql.placeholder('antifeatureJson')}`,
      icon_url: sql`${sql.placeholder('iconUrl')}`,
      code: sql`${sql.placeholder('code')}`,
      file_path: sql`${sql.placeholder('filePath')}`,
      site_ids_json: sql`${sql.placeholder('siteIdsJson')}`,
      enabled: sql`${sql.placeholder('enabled')}`,
      auto_update_enabled: sql`${sql.placeholder('autoUpdateEnabled')}`,
      created_at: dateEncoded ? sql.placeholder('now') : sql`${sql.placeholder('now')}`,
      updated_at: dateEncoded ? sql.placeholder('now') : sql`${sql.placeholder('now')}`,
      deleted_at: sql`null`,
    })
    .prepare()
  return Reflect.apply(prepared.run, prepared, [input])
}

describe('behavioral negative controls for rejected create shapes', () => {
  it('ordinary schema-order values succeeds but stores different cells for balanced raw containers', () => {
    const rows = []
    for (const wrong of [false, true]) {
      const db = initialize()
      const input = { ...values(), namespace: [], description: ['desc', 'fill'] }
      try {
        const prepared = prepareCreateUserScriptInsert(db)
        const result: Database.RunResult = wrong
          ? ordinary(db, input)
          : Reflect.apply(prepared.run, prepared, [input])
        expect(result.changes).toBe(1)
        rows.push(db.prepare('SELECT description,namespace,identity_name FROM user_scripts').get())
      } finally {
        db.close()
      }
    }
    expect(rows[0]).toEqual({ description: 'fill', namespace: 'Identity', identity_name: 'desc' })
    expect(rows[1]).not.toEqual(rows[0])
  })

  it('an interleaved extra boundNULL succeeds but shifts stored cells under raw container flattening', () => {
    const rows = []
    for (const wrong of [false, true]) {
      const db = initialize()
      const input = { ...values({ noframes: 0 }), noframes: [0, 'document-start'], updateUrl: [] }
      try {
        let result: Database.RunResult
        if (wrong) {
          const columns = [
            'id',
            'name',
            'namespace',
            'identity_name',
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
            'deleted_at',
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
            'created_at',
            'updated_at',
          ]
          const args = vector(values({ noframes: 0 }))
          args[12] = input.noframes
          args[14] = input.updateUrl
          args.splice(14, 0, null)
          result = db
            .prepare(
              `INSERT INTO user_scripts (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`,
            )
            .run(...args)
        } else {
          const prepared = prepareCreateUserScriptInsert(db)
          result = Reflect.apply(prepared.run, prepared, [input])
        }
        expect(result.changes).toBe(1)
        rows.push(db.prepare('SELECT deleted_at,update_url FROM user_scripts').get())
      } finally {
        db.close()
      }
    }
    expect(rows).toEqual([
      { deleted_at: null, update_url: 'document-end' },
      { deleted_at: 'document-end', update_url: null },
    ])
  })

  it('a timestamp column encoder rejects the original raw millisecond clock', () => {
    const db = initialize()
    try {
      expect(prepareCreateUserScriptInsert(db).run(values()).changes).toBe(1)
      const result = attempt(() =>
        ordinary(db, values({ id: 'second', identityName: 'Second' }), true),
      )
      expect(result.ok).toBe(false)
      expect(
        db.prepare('SELECT created_at,typeof(created_at) storage FROM user_scripts').get(),
      ).toEqual({ created_at: NOW, storage: 'integer' })
    } finally {
      db.close()
    }
  })

  it('a changes gate suppresses the preserved successful IGNORE event', () => {
    const db = initialize()
    try {
      db.exec(
        'CREATE TRIGGER proof_ignore BEFORE INSERT ON user_scripts BEGIN SELECT RAISE(IGNORE); END',
      )
      const result = prepareCreateUserScriptInsert(db).run(values())
      const originalTopics = ['scripts']
      const gatedTopics = result.changes > 0 ? ['scripts'] : []
      expect(result.changes).toBe(0)
      expect(gatedTopics).not.toEqual(originalTopics)
    } finally {
      db.close()
    }
  })

  it('reselecting a stored UTF8 identity changes the captured JS UUID return', () => {
    compare(({ db, create, hit }) => {
      Object.defineProperty(crypto, 'randomUUID', {
        configurable: true,
        value: () => {
          hit('uuid')
          return '\ud800'
        },
      })
      const captured = create(full())
      const stored = db.prepare('SELECT id FROM user_scripts').pluck().get()
      expect(captured).toBe('\ud800')
      expect(stored).toBe('\ufffd')
      expect(stored).not.toBe(captured)
    })
  })

  it('the attempt harness does not turn assertion failures into matching operation errors', () => {
    const error = new assert.AssertionError({ message: 'must escape comparison' })
    expect(() =>
      attempt(() => {
        throw error
      }),
    ).toThrow(error)
  })
})
