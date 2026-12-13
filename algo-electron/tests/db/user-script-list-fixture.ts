import assert from 'node:assert/strict'
import type Database from 'better-sqlite3'
import {
  listUserScriptRows,
  listEnabledUserScriptRows,
} from '../../electron/db/repositories/userScript/lists'
import {
  oldListUserScriptRows,
  oldListEnabledUserScriptRows,
  createUserScriptListOracle,
} from './user-script-list-oracle'

export const RAW_KEYS = [
  'id',
  'name',
  'description',
  'version',
  'match_urls_json',
  'code',
  'enabled',
  'created_at',
  'updated_at',
  'file_path',
  'site_ids_json',
  'deleted_at',
  'namespace',
  'identity_name',
  'auto_update_enabled',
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
] as const
const FLAGS = ['enabled', 'auto_update_enabled', 'noframes'] as const
export const DTO_KEYS = [...RAW_KEYS.filter((key) => !FLAGS.some((flag) => flag === key)), ...FLAGS]
const JSON_KEYS = [
  'match_urls_json',
  'site_ids_json',
  'include_rules_json',
  'exclude_rules_json',
  'exclude_match_rules_json',
  'grant_json',
  'connect_json',
  'antifeature_json',
] as const
type Row = Record<(typeof RAW_KEYS)[number], unknown>
export function insert(handle: Database.Database, overrides: Partial<Row> = {}): Row {
  const row: Row = {
    id: 'script',
    name: 'Display',
    description: null,
    version: null,
    match_urls_json: '@unparsed',
    code: 'synthetic source',
    enabled: 1,
    created_at: 0,
    updated_at: 1,
    file_path: null,
    site_ids_json: null,
    deleted_at: null,
    namespace: 'namespace',
    identity_name: 'Identity',
    auto_update_enabled: 1,
    include_rules_json: '[]',
    exclude_rules_json: '[]',
    exclude_match_rules_json: '[]',
    grant_json: '[]',
    connect_json: '[]',
    noframes: 0,
    run_at: 'document-idle',
    update_url: null,
    download_url: null,
    last_install_url: null,
    antifeature_json: '[]',
    icon_url: null,
    ...overrides,
  }
  handle
    .prepare(
      `INSERT INTO user_scripts (${RAW_KEYS.join(',')}) VALUES (${RAW_KEYS.map(() => '?').join(',')})`,
    )
    .run(...RAW_KEYS.map((key) => row[key]))
  return row
}
export function snapshot(handle: Database.Database) {
  const tables = handle
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name",
    )
    .all()
  return {
    schema: handle.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    rows: tables.map(({ name }) =>
      handle.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}"`).all(),
    ),
    counters: handle.prepare('SELECT changes(),total_changes(),last_insert_rowid()').get(),
    pragmas: ['foreign_keys', 'query_only', 'journal_mode', 'schema_version', 'user_version'].map(
      (key) => [key, handle.pragma(key)],
    ),
    inTransaction: handle.inTransaction,
  }
}

export type ListKind = 'all' | 'enabled'
export type Fault = { stage: 'prepare' | 'all'; error: unknown }
function outcome(read: () => unknown) {
  try {
    return { ok: true as const, value: read() }
  } catch (error) {
    return { ok: false as const, error }
  }
}
function errorInfo(error: unknown, damaged: boolean) {
  if (!(error instanceof Error)) return error
  return {
    name: error.name,
    constructor: error.constructor.name,
    ...('code' in error ? { code: error.code } : {}),
    ...(damaged ? {} : { message: error.message }),
  }
}
export function observe(handle: Database.Database, read: () => unknown, fault?: Fault) {
  const trace: string[] = []
  const queries: string[] = []
  const args: unknown[][] = []
  const original = handle.prepare
  handle.prepare = new Proxy(original, {
    apply(target, receiver, values: unknown[]) {
      trace.push('prepare')
      queries.push(String(values[0]))
      if (fault?.stage === 'prepare') throw fault.error
      const statement: Database.Statement = Reflect.apply(target, receiver, values)
      statement.all = new Proxy(statement.all, {
        apply(all, allReceiver, bindings: unknown[]) {
          trace.push('all')
          args.push(bindings)
          if (fault?.stage === 'all') throw fault.error
          return Reflect.apply(all, allReceiver, bindings)
        },
      })
      return statement
    },
  })
  try {
    return { result: outcome(read), trace, queries, args }
  } finally {
    handle.prepare = original
  }
}
export function compareLists(
  handle: Database.Database,
  kind: ListKind,
  mapped?: () => unknown,
  fault?: Fault,
  damaged = false,
) {
  const previousState = handle.open ? snapshot(handle) : undefined
  const oracle = createUserScriptListOracle({ getDb: () => handle })
  const old = observe(
    handle,
    mapped
      ? () => (kind === 'all' ? oracle.getAllScripts() : oracle.getEnabledScripts())
      : () =>
          kind === 'all' ? oldListUserScriptRows(handle) : oldListEnabledUserScriptRows(handle),
    fault,
  )
  const next = observe(
    handle,
    mapped ??
      (() => (kind === 'all' ? listUserScriptRows(handle) : listEnabledUserScriptRows(handle))),
    fault,
  )
  assert.deepEqual(next.trace, old.trace)
  assert.deepEqual(next.args, old.args)
  for (const observed of [old, next]) {
    assert.equal(observed.queries.length, 1)
    assert.deepEqual(observed.args, observed.trace.includes('all') ? [[]] : [])
    if (fault) {
      assert.ok(!observed.result.ok)
      assert.equal(observed.result.error, fault.error)
    }
  }
  const predicate = kind === 'all' ? 'deleted_at IS NULL' : 'enabled = 1 AND deleted_at IS NULL'
  assert.equal(
    old.queries[0].replace(/\s+/g, ' ').trim(),
    `SELECT * FROM user_scripts WHERE ${predicate} ORDER BY created_at ASC, id ASC`,
  )
  const where =
    kind === 'all'
      ? '"user_scripts"."deleted_at" is null'
      : '("user_scripts"."enabled" = 1 and "user_scripts"."deleted_at" is null)'
  assert.equal(
    next.queries[0],
    `select ${RAW_KEYS.map((key) => `"${key}"`).join(', ')} from "user_scripts" where ${where} order by "user_scripts"."created_at" asc, "user_scripts"."id" asc`,
  )
  assert.equal(next.result.ok, old.result.ok)
  if (next.result.ok && old.result.ok) {
    assert.deepEqual(next.result.value, old.result.value)
    assert.ok(Array.isArray(next.result.value) && Array.isArray(old.result.value))
    next.result.value.forEach((row: unknown, index: number) => {
      assert.ok(row && typeof row === 'object')
      assert.deepEqual(Reflect.ownKeys(row), mapped ? DTO_KEYS : RAW_KEYS)
      assert.equal(Object.getPrototypeOf(row), Object.prototype)
      assert.ok(Array.isArray(old.result.value))
      assert.deepEqual(
        Object.getOwnPropertyDescriptors(row),
        Object.getOwnPropertyDescriptors(old.result.value[index]),
      )
    })
  } else if (!next.result.ok && !old.result.ok) {
    assert.deepEqual(errorInfo(next.result.error, damaged), errorInfo(old.result.error, damaged))
  }
  if (previousState !== undefined) assert.deepEqual(snapshot(handle), previousState)
  return next
}
export function bothLists(handle: Database.Database) {
  compareLists(handle, 'all')
  compareLists(handle, 'enabled')
}
export { JSON_KEYS }
