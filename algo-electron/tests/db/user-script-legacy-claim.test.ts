import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { updateScriptWithLegacyClaim } from '../../electron/db/repositories/userScript/mutations'
import {
  prepareLegacyUserScriptClaim,
  updateClaimedUserScriptContent,
  type LegacyUserScriptContentColumn,
} from '../../electron/db/repositories/userScript/legacy-claim'
import type { UserScriptUpdateInput } from '../../electron/db/repositories/userScript/types'
import * as changes from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import type { DataChangedPayload } from '../../src/shared/types/data'
import { createOldLegacyService, type LegacyDependencies } from './user-script-legacy-claim-oracle'
import { RAW_KEYS, insert } from './user-script-list-fixture'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const FIELDS = [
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
] as const
const IGNORED = ['name', 'site_ids_json', 'enabled', 'auto_update_enabled'] as const
const CHILDREN = [
  'user_script_values',
  'user_script_resources',
  'user_script_host_permissions',
  'user_script_update_state',
] as const
const PATCH = {
  description: 'Description',
  version: '2',
  match_urls_json: 'unparsed-match',
  include_rules_json: '["include"]',
  exclude_rules_json: '["exclude"]',
  exclude_match_rules_json: '["exclude-match"]',
  grant_json: '["GM_getValue"]',
  connect_json: '["example.invalid"]',
  noframes: true,
  run_at: 'document-start',
  update_url: 'update',
  download_url: 'download',
  last_install_url: 'install',
  antifeature_json: '["ad"]',
  icon_url: 'icon',
  code: 'new-source',
  file_path: 'new-path',
} satisfies UserScriptUpdateInput
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Wrong =
  | 'empty-success'
  | 'early-getter'
  | 'merged-clock'
  | 'loose-claim'
  | 'loose-content'
  | 'no-namespace'
  | 'all-column'
type Call = { query: string; bindings: unknown[]; reads: number; native?: Database.RunResult }
type Scenario = {
  db: Database.Database
  update: typeof updateScriptWithLegacyClaim
  trace: string[]
  calls: Call[]
  events: (DataChangedPayload & { inTransaction: boolean })[]
  errors: unknown[]
  hit: (stage: string) => void
  failAt: (stage: string, error: unknown) => void
  changeResult: (stage: number, value: unknown) => void
}
afterEach(() => vi.restoreAllMocks())

function initialize() {
  const db = new Database(':memory:')
  db.exec(baseline)
  db.pragma('foreign_keys=ON')
  insert(db, { namespace: null, enabled: 0, auto_update_enabled: 0, site_ids_json: '["kept"]' })
  db.exec(`
    INSERT INTO user_script_values VALUES('value','script','kept','true',0,1);
    INSERT INTO user_script_resources(id,script_id,resource_kind,resource_key,declaration_order,source_url,content_blob,created_at,updated_at)
      VALUES('resource','script','resource','old',0,'https://example.invalid/old',X'00FF',0,1);
    INSERT INTO user_script_host_permissions(id,script_id,host_pattern,granted_at)
      VALUES('permission','script','example.invalid',0);
    INSERT INTO user_script_update_state(script_id,updated_at) VALUES('script',1);
    CREATE TABLE proof_audit(column_name TEXT);
  `)
  return db
}
function state(db: Database.Database) {
  return {
    parents: db.prepare(`SELECT ${RAW_KEYS.join(',')} FROM user_scripts ORDER BY id`).all(),
    children: CHILDREN.map((table) => db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()),
    storage: db
      .prepare(
        `SELECT ${RAW_KEYS.map((key) => `typeof(${key}) AS ${key}`).join(',')} FROM user_scripts ORDER BY id`,
      )
      .all(),
    audit: db.prepare('SELECT column_name FROM proof_audit ORDER BY rowid').all(),
    inTransaction: db.inTransaction,
  }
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
function errorInfo(error: unknown) {
  return error instanceof Error
    ? { name: error.name, message: error.message, ...('code' in error ? { code: error.code } : {}) }
    : error
}
function outcome(result: Outcome) {
  return result.ok ? result : { ok: false, error: errorInfo(result.error) }
}
function invoke(
  update: typeof updateScriptWithLegacyClaim,
  data: unknown,
  namespace: unknown = 'canonical',
  id: unknown = 'script',
) {
  return Reflect.apply(update, undefined, [id, namespace, data])
}
// Test-only, single-defect controls compiled from the independent complete old wrapper.
// Every replacement is asserted to occur; a missing mutation cannot pass as a control.
function wrongService(dependencies: LegacyDependencies, kind: Wrong) {
  let source = createOldLegacyService(dependencies).updateScriptWithLegacyClaim.toString()
  const replace = (pattern: string | RegExp, value: string) => {
    const changed = source.replace(pattern, value)
    expect(changed).not.toBe(source)
    source = changed
  }
  if (kind === 'empty-success')
    replace(
      /throw new Error\(["']Imported userscript update has no content changes["']\)/,
      'return',
    )
  if (kind === 'early-getter') replace('const db = getDb()', 'void data.code; const db = getDb()')
  if (kind === 'merged-clock') {
    replace(/nowMillis\(\)/g, 'capturedNow')
    replace(
      'const transaction = db.transaction(() => {',
      'const transaction = db.transaction(() => { const capturedNow = nowMillis();',
    )
  }
  if (kind === 'loose-claim') replace('claim.changes !== 1', 'claim.changes < 1')
  if (kind === 'loose-content') replace('update.changes !== 1', 'update.changes < 1')
  if (kind === 'no-namespace') {
    replace(' AND namespace = ?', '')
    replace('.run(...values, namespace)', '.run(...values)')
  }
  if (kind === 'all-column')
    replace(
      /sets.push\((["'])updated_at = \?\1\)/,
      "sets.push('name = name'); sets.push('updated_at = ?')",
    )
  const compile = new Function(
    'getDb',
    'nowMillis',
    'emitDataChanged',
    'withDataChangeTransaction',
    `return (${source})`,
  )
  const update: typeof updateScriptWithLegacyClaim = Reflect.apply(compile, undefined, [
    dependencies.getDb,
    dependencies.nowMillis,
    dependencies.emitDataChanged,
    dependencies.withDataChangeTransaction,
  ])
  return update
}
function observe(implementation: 'old' | 'current' | Wrong, run: (scenario: Scenario) => unknown) {
  const db = initialize(),
    trace: string[] = [],
    calls: Call[] = [],
    errors: unknown[] = []
  const events: Scenario['events'] = [],
    controlled = new Map<number, unknown>()
  let fault: { stage: string; error: unknown } | undefined,
    clocks = 0
  const hit = (stage: string) => {
    trace.push(stage)
    if (fault?.stage === stage) throw fault.error
  }
  const nativePrepare = db.prepare,
    nativeTransaction = db.transaction
  const originalEmit = changes.emitDataChanged,
    originalScope = changes.withDataChangeTransaction
  const provider = vi.spyOn(connection, 'getDb').mockImplementation(() => {
    hit('getDb')
    return db
  })
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
    hit(`clock:${++clocks}`)
    return clocks === 1 ? 17 : 23
  })
  const emit = vi.spyOn(changes, 'emitDataChanged').mockImplementation((tables) => {
    hit('emit')
    originalEmit(tables)
  })
  const scope = vi.spyOn(changes, 'withDataChangeTransaction').mockImplementation((operation) => {
    hit('scope')
    return originalScope(operation)
  })
  const off = changes.subscribeDataChanges((payload) => {
    events.push({ ...payload, inTransaction: db.inTransaction })
    trace.push(`event:${db.inTransaction}`)
  })
  db.prepare = new Proxy(nativePrepare, {
    apply(target, receiver, args: unknown[]) {
      const query = String(args[0])
      if (
        !/^\s*(?:UPDATE\s+user_scripts|with\s+"?(?:legacy_user_script_claim_values|claimed_user_script_content_values))/i.test(
          query,
        )
      ) {
        if (/^\s*select\b/i.test(query)) trace.push('select')
        return Reflect.apply(target, receiver, args)
      }
      const stage = calls.length + 1,
        call: Call = { query, bindings: [], reads: 0 }
      calls.push(call)
      hit(`prepare:${stage}`)
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      statement.run = new Proxy(statement.run, {
        apply(nativeRun, runReceiver, args: unknown[]) {
          hit(`run:${stage}`)
          call.bindings = args.length === 1 && Array.isArray(args[0]) ? args[0] : args
          const result: Database.RunResult = Reflect.apply(nativeRun, runReceiver, args)
          call.native = result
          return new Proxy(result, {
            get(target, key, receiver) {
              if (key === 'changes') {
                call.reads++
                hit(`changes:${stage}`)
                return controlled.has(stage)
                  ? controlled.get(stage)
                  : Reflect.get(target, key, receiver)
              }
              if (key === 'lastInsertRowid') {
                hit('forbidden:rowid')
                throw new Error('lastInsertRowid must remain unread')
              }
              return Reflect.get(target, key, receiver)
            },
          })
        },
      })
      return statement
    },
  })
  db.transaction = new Proxy(nativeTransaction, {
    apply(target, receiver, args: unknown[]) {
      hit('transaction:construct')
      const callback = args[0]
      assert.equal(typeof callback, 'function')
      const wrapped = new Proxy(callback as (...values: unknown[]) => unknown, {
        apply(fn, receiver, args: unknown[]) {
          try {
            return Reflect.apply(fn, receiver, args)
          } catch (error) {
            errors.push(error)
            throw error
          }
        },
      })
      const transaction: Database.Transaction<() => unknown> = Reflect.apply(target, receiver, [
        wrapped,
        ...args.slice(1),
      ])
      return new Proxy(transaction, {
        apply(fn, receiver, args: unknown[]) {
          hit('transaction:invoke')
          const result: unknown = Reflect.apply(fn, receiver, args)
          trace.push('transaction:return')
          return result
        },
      })
    },
  })
  try {
    const dependencies: LegacyDependencies = {
      getDb: connection.getDb,
      nowMillis,
      emitDataChanged: changes.emitDataChanged,
      withDataChangeTransaction: changes.withDataChangeTransaction,
    }
    const update =
      implementation === 'current'
        ? updateScriptWithLegacyClaim
        : implementation === 'old'
          ? createOldLegacyService(dependencies).updateScriptWithLegacyClaim
          : wrongService(dependencies, implementation)
    const result = run({
      db,
      update,
      trace,
      calls,
      events,
      errors,
      hit,
      failAt(stage, error) {
        fault = { stage, error }
      },
      changeResult(stage, value) {
        controlled.set(stage, value)
      },
    })
    return {
      result,
      trace,
      events,
      errors: errors.map(errorInfo),
      state: state(db),
      calls: calls.map(({ bindings, reads, native }) => ({ bindings, reads, native })),
    }
  } finally {
    db.prepare = nativePrepare
    db.transaction = nativeTransaction
    off()
    scope.mockRestore()
    emit.mockRestore()
    clock.mockRestore()
    provider.mockRestore()
    if (db.open) db.close()
  }
}
function compare(run: (scenario: Scenario) => unknown) {
  const old = observe('old', run),
    current = observe('current', run)
  expect(current).toEqual(old)
}
function tracedInput(hit: Scenario['hit']) {
  const input = { ...PATCH }
  for (const key of FIELDS) {
    let reads = 0
    Object.defineProperty(input, key, {
      get() {
        hit(`${key}:${++reads}`)
        return PATCH[key]
      },
    })
  }
  for (const key of IGNORED)
    Object.defineProperty(input, key, {
      get() {
        hit(`forbidden:${key}`)
        throw new Error('ignored field')
      },
    })
  return input
}
function auditColumns(db: Database.Database) {
  for (const key of RAW_KEYS)
    db.exec(
      `CREATE TRIGGER audit_${key} AFTER UPDATE OF ${key} ON user_scripts BEGIN INSERT INTO proof_audit VALUES('${key}'); END`,
    )
}
function changeNamespace(db: Database.Database) {
  db.exec(
    "CREATE TRIGGER proof_namespace AFTER UPDATE OF namespace ON user_scripts WHEN NEW.namespace='canonical' BEGIN UPDATE user_scripts SET namespace='changed' WHERE id=NEW.id; END",
  )
}
function assertVectors(calls: Call[], content: unknown[]) {
  expect(calls).toHaveLength(2)
  for (const [index, expected] of [['canonical', 17, 'script'], content].entries()) {
    expect(calls[index]?.query.match(/\?/g)).toHaveLength(expected.length)
    expect(calls[index]?.bindings).toHaveLength(expected.length)
    for (const [position, value] of expected.entries())
      expect(Object.is(calls[index]?.bindings[position], value)).toBe(true)
  }
}

// Node-hosted semantics. The separate Electron suite owns real-runtime and COMMIT evidence.
describe('transactional legacy claim against the frozen full wrapper', () => {
  it('preserves typed boundaries and both helpers return the original native result', () => {
    expectTypeOf(updateScriptWithLegacyClaim).toEqualTypeOf<
      (id: string, namespace: string, data: UserScriptUpdateInput) => boolean
    >()
    expectTypeOf(prepareLegacyUserScriptClaim).toEqualTypeOf<
      (db: Database.Database) => {
        run(namespace: string, now: number, id: string): Database.RunResult
      }
    >()
    expectTypeOf(updateClaimedUserScriptContent).toEqualTypeOf<
      (
        db: Database.Database,
        columns: readonly LegacyUserScriptContentColumn[],
        rawValues: readonly (string | number | null)[],
        namespace: string,
      ) => Database.RunResult
    >()
    const db = initialize(),
      nativePrepare = db.prepare,
      results: Database.RunResult[] = []
    db.prepare = new Proxy(nativePrepare, {
      apply(target, receiver, args: unknown[]) {
        const statement: Database.Statement = Reflect.apply(target, receiver, args)
        statement.run = new Proxy(statement.run, {
          apply(run, receiver, values: unknown[]) {
            const result: Database.RunResult = Reflect.apply(run, receiver, values)
            results.push(result)
            return result
          },
        })
        return statement
      },
    })
    try {
      const claim = prepareLegacyUserScriptClaim(db).run('canonical', 17, 'script')
      expect(claim).toBe(results[0])
      const content = updateClaimedUserScriptContent(
        db,
        ['code', 'updated_at'],
        ['new', 23, 'script'],
        'canonical',
      )
      expect(content).toBe(results[1])
    } finally {
      db.prepare = nativePrepare
      db.close()
    }
  })
  it.each(FIELDS)('updates only selected %s and preserves the four child families', (key) =>
    compare(({ db, update, calls, events }) => {
      auditColumns(db)
      const before = state(db),
        value = key === 'noframes' ? 1 : PATCH[key]
      expect(update('script', 'canonical', { [key]: PATCH[key] })).toBe(true)
      const after = state(db)
      expect(after.parents).toEqual([
        { ...(before.parents[0] as object), namespace: 'canonical', updated_at: 23, [key]: value },
      ])
      expect(after.children).toEqual(before.children)
      expect(after.audit).toEqual(
        expect.arrayContaining([{ column_name: key }, { column_name: 'namespace' }]),
      )
      expect(after.audit).toHaveLength(4)
      expect(
        after.audit.filter(
          (entry) => (entry as { column_name: string }).column_name === 'updated_at',
        ),
      ).toHaveLength(2)
      assertVectors(calls, [value, 23, 'script', 'canonical'])
      expect(calls.map((call) => call.reads)).toEqual([1, 1])
      expect(events).toEqual([{ tables: ['scripts'], inTransaction: false }])
    }),
  )
  it('keeps full getter, eager prepare, two-clock, raw binding and commit/event order', () =>
    compare(({ update, trace, calls, hit }) => {
      expect(update('script', 'canonical', tracedInput(hit))).toBe(true)
      expect(trace).toEqual([
        'getDb',
        'transaction:construct',
        'scope',
        'transaction:invoke',
        'prepare:1',
        'clock:1',
        'run:1',
        'changes:1',
        ...FIELDS.flatMap((key) => [`${key}:1`, `${key}:2`]),
        'clock:2',
        'prepare:2',
        'run:2',
        'changes:2',
        'emit',
        'transaction:return',
        'event:false',
      ])
      assertVectors(calls, [
        ...FIELDS.map((key) => (key === 'noframes' ? 1 : PATCH[key])),
        23,
        'script',
        'canonical',
      ])
    }))
  it('keeps sparse wrapper order when schema property order differs', () =>
    compare(({ update, calls }) => {
      expect(update('script', 'canonical', { code: 'new-code', icon_url: 'new-icon' })).toBe(true)
      assertVectors(calls, ['new-icon', 'new-code', 23, 'script', 'canonical'])
    }))
  it.each([
    ['empty', {}],
    ['unknown', { unknown: 'ignored' }],
    ['ignored', Object.fromEntries(IGNORED.map((key) => [key, 'ignored']))],
    ['undefined', Object.fromEntries(FIELDS.map((key) => [key, undefined]))],
  ])('rolls back %s content without a second clock, query or event', (_name, input) =>
    compare(({ db, update, trace, calls, errors, events }) => {
      const before = state(db)
      expect(invoke(update, input)).toBe(false)
      expect(state(db)).toEqual(before)
      expect(calls).toHaveLength(1)
      expect(trace.filter((stage) => stage.startsWith('clock:'))).toEqual(['clock:1'])
      expect(errors.map(errorInfo)).toEqual([
        { name: 'Error', message: 'Imported userscript update has no content changes' },
      ])
      expect(events).toEqual([])
    }),
  )
  it('does not read ignored properties or enumerate unknown own keys', () =>
    compare(({ db, update, hit, trace }) => {
      const input = Object.create(
        null,
        Object.fromEntries(
          IGNORED.map((key) => [
            key,
            {
              get() {
                hit(`forbidden:${key}`)
                throw new Error('ignored')
              },
            },
          ]),
        ),
      )
      const before = state(db)
      expect(
        invoke(
          update,
          new Proxy(input, {
            ownKeys() {
              hit('forbidden:ownKeys')
              throw new Error('must not enumerate')
            },
          }),
        ),
      ).toBe(false)
      expect(state(db)).toEqual(before)
      expect(trace.some((item) => item.startsWith('forbidden:'))).toBe(false)
    }))
  it.each([0, 2, '1', 1n, false])('keeps strict claim changes for %s', (value) =>
    compare(({ db, update, hit, changeResult, trace, calls, events, errors }) => {
      const before = state(db)
      changeResult(1, value)
      expect(update('script', 'canonical', tracedInput(hit))).toBe(false)
      expect(state(db)).toEqual(before)
      expect(calls.map((call) => call.reads)).toEqual([1])
      expect(trace.some((item) => item.startsWith('description:'))).toBe(false)
      expect(events).toEqual([])
      expect(errors.map(errorInfo)).toEqual([
        { name: 'Error', message: 'Legacy userscript identity is no longer available' },
      ])
    }),
  )
  it.each([0, 2, '1', 1n, false])('keeps strict content changes for %s', (value) =>
    compare(({ db, update, changeResult, calls, events, errors }) => {
      const before = state(db)
      changeResult(2, value)
      expect(update('script', 'canonical', { code: 'new' })).toBe(false)
      expect(state(db)).toEqual(before)
      expect(calls.map((call) => call.reads)).toEqual([1, 1])
      expect(events).toEqual([])
      expect(errors.map(errorInfo)).toEqual([
        { name: 'Error', message: 'Legacy userscript update failed' },
      ])
    }),
  )
  it.each([
    'getDb',
    'transaction:construct',
    'transaction:invoke',
    'prepare:1',
    'clock:1',
    'run:1',
    'changes:1',
    'description:1',
    'description:2',
    'code:2',
    'clock:2',
    'prepare:2',
    'run:2',
    'changes:2',
    'emit',
  ])('preserves the catch and rollback boundary at %s', (stage) =>
    compare(({ db, update, hit, failAt, events }) => {
      const sentinel = new Error(stage),
        before = state(db)
      failAt(stage, sentinel)
      const result = attempt(() => update('script', 'canonical', tracedInput(hit)))
      if (stage === 'getDb' || stage === 'transaction:construct') {
        expect(result.ok).toBe(false)
        if (!result.ok) expect(result.error).toBe(sentinel)
      } else expect(result).toEqual({ ok: true, value: false })
      expect(state(db)).toEqual(before)
      expect(events).toEqual([])
      return outcome(result)
    }),
  )
  it.each(['local:blocked', null, 9])(
    'handles namespace %s before all DB/input/clock access',
    (namespace) =>
      compare(({ update, trace, hit }) => {
        const result = attempt(() => invoke(update, tracedInput(hit), namespace))
        expect(trace).toEqual([])
        if (typeof namespace === 'string') expect(result).toEqual({ ok: true, value: false })
        else expect(result.ok).toBe(false)
        return outcome(result)
      }),
  )
  it('preserves a throwing namespace method error by identity', () =>
    compare(({ update, trace }) => {
      const sentinel = new Error('namespace'),
        namespace = {
          startsWith() {
            throw sentinel
          },
        }
      const result = attempt(() => invoke(update, {}, namespace))
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toBe(sentinel)
      expect(trace).toEqual([])
      return outcome(result)
    }))
  it('retains inherited nonenumerable second reads, undefined binding and noframes truthiness', () =>
    compare(({ db, update, calls }) => {
      let descriptionReads = 0,
        flagReads = 0
      const input = Object.create(
        Object.create(null, {
          description: {
            get() {
              return ++descriptionReads === 1 ? 'first' : undefined
            },
          },
          noframes: {
            get() {
              return ++flagReads === 1 ? false : 'truthy'
            },
          },
        }),
      )
      expect(invoke(update, input)).toBe(true)
      assertVectors(calls, [undefined, 1, 23, 'script', 'canonical'])
      expect(db.prepare('SELECT description,noframes FROM user_scripts').get()).toEqual({
        description: null,
        noframes: 1,
      })
      expect([descriptionReads, flagReads]).toEqual([2, 2])
    }))
  it('preserves native flattening of raw container values and their original references', () =>
    compare(({ db, update, calls }) => {
      const icon = ['icon-first', 'code-second'],
        code: unknown[] = []
      expect(invoke(update, { icon_url: icon, code })).toBe(true)
      assertVectors(calls, [icon, code, 23, 'script', 'canonical'])
      expect(db.prepare('SELECT icon_url,code FROM user_scripts').get()).toEqual({
        icon_url: 'icon-first',
        code: 'code-second',
      })
    }))
  it.each(['missing', 'claimed', 'deleted-zero', 'deleted-positive'])(
    'retains target predicate: %s',
    (kind) =>
      compare(({ db, update, calls, events }) => {
        if (kind === 'claimed') db.exec("UPDATE user_scripts SET namespace='already'")
        if (kind.startsWith('deleted'))
          db.exec(`UPDATE user_scripts SET deleted_at=${kind === 'deleted-zero' ? 0 : 9}`)
        const before = state(db)
        expect(
          update(kind === 'missing' ? 'missing' : 'script', 'canonical', { code: 'new' }),
        ).toBe(false)
        expect(state(db)).toEqual(before)
        expect(calls).toHaveLength(1)
        expect(events).toEqual([])
      }),
  )
  it('keeps original namespace equality after an AFTER-claim rewrite', () =>
    compare(({ db, update, calls, events }) => {
      changeNamespace(db)
      const before = state(db)
      expect(update('script', 'canonical', { code: 'new' })).toBe(false)
      expect(calls.map((call) => call.native?.changes)).toEqual([1, 0])
      expect(state(db)).toEqual(before)
      expect(events).toEqual([])
    }))
  it.each([
    ['canonical-unique', 'SQLITE_CONSTRAINT_UNIQUE'],
    ['notnull', 'SQLITE_CONSTRAINT_NOTNULL'],
    ['json-check', 'SQLITE_CONSTRAINT_CHECK'],
  ])('rolls back actual %s errors with ordinary ABORT semantics', (kind, code) =>
    compare(({ db, update, errors, events }) => {
      if (kind === 'canonical-unique') insert(db, { id: 'canonical', namespace: 'canonical' })
      const before = state(db),
        data =
          kind === 'notnull'
            ? { code: null }
            : kind === 'json-check'
              ? { include_rules_json: '{}' }
              : { code: 'new' }
      expect(invoke(update, data)).toBe(false)
      expect(state(db)).toEqual(before)
      expect(errors.map(errorInfo)).toEqual([expect.objectContaining({ code })])
      expect(events).toEqual([])
    }),
  )
  it.each(['IGNORE', 'ABORT', 'FAIL'])(
    'rolls back content RAISE(%s), including trigger side effects',
    (mode) =>
      compare(({ db, update, events }) => {
        db.exec(
          `CREATE TRIGGER proof_stop BEFORE UPDATE OF code ON user_scripts BEGIN INSERT INTO proof_audit VALUES('before'); SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'refused'"}); END`,
        )
        const before = state(db)
        expect(update('script', 'canonical', { code: 'new' })).toBe(false)
        expect(state(db)).toEqual(before)
        expect(events).toEqual([])
      }),
  )
  it('does not reselect after successful content deletion by an AFTER trigger', () =>
    compare(({ db, update, events, calls, trace }) => {
      db.exec(
        'CREATE TRIGGER proof_delete AFTER UPDATE OF code ON user_scripts BEGIN DELETE FROM user_scripts WHERE id=NEW.id; END',
      )
      expect(update('script', 'canonical', { code: 'new' })).toBe(true)
      expect(trace.includes('select')).toBe(false)
      expect(state(db).parents).toEqual([])
      expect(state(db).children).toEqual([[], [], [], []])
      expect(calls).toHaveLength(2)
      expect(events).toEqual([{ tables: ['scripts'], inTransaction: false }])
    }))
  it.each([
    'empty-success',
    'early-getter',
    'merged-clock',
    'loose-claim',
    'loose-content',
    'no-namespace',
    'all-column',
  ] satisfies Wrong[])('rejects the causal negative control %s', (kind) => {
    const run = ({ db, update, changeResult, hit }: Scenario) => {
      if (kind === 'no-namespace') changeNamespace(db)
      if (kind === 'all-column') auditColumns(db)
      if (kind === 'loose-claim' || kind === 'early-getter')
        changeResult(1, kind === 'loose-claim' ? 2 : 0)
      if (kind === 'loose-content') changeResult(2, 2)
      return outcome(
        attempt(() =>
          update('script', 'canonical', kind === 'empty-success' ? {} : tracedInput(hit)),
        ),
      )
    }
    const original = observe('old', run),
      wrong = observe(kind, run)
    expect(wrong).not.toEqual(original)
    if (
      kind === 'empty-success' ||
      kind === 'loose-claim' ||
      kind === 'loose-content' ||
      kind === 'no-namespace'
    ) {
      expect(original.result).toEqual({ ok: true, value: false })
      expect(wrong.result).toEqual({ ok: true, value: true })
    } else expect(wrong.result).toEqual(original.result)
  })
  it('rejects schema-ordered raw bindings even when both content updates succeed', () => {
    const rows = []
    for (const wrong of [false, true]) {
      const db = initialize()
      try {
        expect(prepareLegacyUserScriptClaim(db).run('canonical', 17, 'script').changes).toBe(1)
        const values = [['icon-first', 'code-second'], [], 23, 'script']
        const result = wrong
          ? createDrizzleClient(db)
              .update(userScripts)
              .set({
                icon_url: sql`${sql.placeholder('icon')}`,
                code: sql`${sql.placeholder('code')}`,
                updated_at: sql`${sql.placeholder('now')}`,
              })
              .where(
                and(
                  eq(userScripts.id, sql`${sql.placeholder('id')}`),
                  isNull(userScripts.deleted_at),
                  eq(userScripts.namespace, sql`${sql.placeholder('namespace')}`),
                ),
              )
              .prepare()
              .run({
                icon: values[0],
                code: values[1],
                now: 23,
                id: 'script',
                namespace: 'canonical',
              })
          : (Reflect.apply(updateClaimedUserScriptContent, undefined, [
              db,
              ['icon_url', 'code', 'updated_at'],
              values,
              'canonical',
            ]) as Database.RunResult)
        expect(result.changes).toBe(1)
        rows.push(db.prepare('SELECT icon_url,code,updated_at FROM user_scripts').get())
      } finally {
        db.close()
      }
    }
    expect(rows[0]).toEqual({ icon_url: 'icon-first', code: 'code-second', updated_at: 23 })
    expect(rows[1]).toEqual({ icon_url: 'code-second', code: '23.0', updated_at: 'icon-first' })
  })
})
