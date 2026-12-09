import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { eq, getTableColumns, isNull, sql } from 'drizzle-orm'
import { afterEach, beforeEach, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import {
  getAllScripts,
  getEnabledScripts,
  getScriptById,
} from '../../electron/db/repositories/userScript/queries'
import {
  listUserScriptRows,
  listEnabledUserScriptRows,
} from '../../electron/db/repositories/userScript/lists'
import type { UserScript, UserScriptRead } from '../../electron/db/repositories/userScript/types'
import * as mapper from '../../electron/db/repositories/userScript/rowMapper'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import { createUserScriptListOracle, oldListUserScriptRows } from './user-script-list-oracle'
import { compareLists, insert, JSON_KEYS, observe, RAW_KEYS } from './user-script-list-fixture'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
let db: Database.Database
let current: Database.Database
let off: () => void
let events: unknown[]
const handles: Database.Database[] = []
beforeEach(() => {
  db = new Database(':memory:')
  db.exec(baseline)
  current = db
  events = []
  vi.spyOn(connection, 'getDb').mockImplementation(() => current)
  vi.spyOn(Date, 'now').mockImplementation(() => {
    throw new Error('unexpected clock')
  })
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
    throw new Error('unexpected UUID')
  })
  off = subscribeDataChanges((event) => events.push(event))
})
afterEach(() => {
  off()
  expect(events).toEqual([])
  expect(Date.now).not.toHaveBeenCalled()
  expect(crypto.randomUUID).not.toHaveBeenCalled()
  vi.restoreAllMocks()
  for (const handle of new Set([db, current, ...handles.splice(0)])) if (handle.open) handle.close()
})
function compare() {
  for (const kind of ['all', 'enabled'] as const) {
    compareLists(current, kind)
    vi.mocked(connection.getDb).mockClear()
    compareLists(current, kind, kind === 'all' ? getAllScripts : getEnabledScripts)
    expect(connection.getDb).toHaveBeenCalledTimes(1)
  }
}
it('keeps both empty lists and nullable/type boundaries', () => {
  compare()
  expect(getAllScripts()).toEqual([])
  expectTypeOf<ReturnType<typeof getAllScripts>>().toEqualTypeOf<UserScriptRead[]>()
  expectTypeOf<ReturnType<typeof getEnabledScripts>>().toEqualTypeOf<UserScriptRead[]>()
  expectTypeOf<ReturnType<typeof getScriptById>>().toEqualTypeOf<UserScript | null>()
})
it('preserves multiple anonymous rows, native ties, both ordering terms and active/enabled filters', () => {
  for (const [index, id] of [
    'z',
    null,
    'a',
    null,
    '',
    'null',
    ' ',
    "literal'_%",
    '中文😀',
    '\ud800',
    'x\0y',
  ].entries()) {
    insert(db, {
      id,
      identity_name: `identity-${index}`,
      enabled: index % 3 === 0 ? 0 : 1,
      created_at: index < 4 ? 4 : 0,
    })
  }
  insert(db, { id: 'deleted', identity_name: 'deleted', deleted_at: 0, created_at: -1 })
  compare()
  expect(getAllScripts()).toHaveLength(11)
  expect(getAllScripts().filter((row) => row.id === null)).toHaveLength(2)
  expect(
    getAllScripts()
      .slice(-4)
      .map((row) => row.id),
  ).toEqual([null, null, 'a', 'z'])
  expect(getEnabledScripts().every((row) => row.enabled)).toBe(true)
})
it.each([
  0,
  -1,
  0.25,
  Number.MAX_SAFE_INTEGER,
  8640000000000001,
  Number.MAX_VALUE,
  Infinity,
  -Infinity,
  '',
  'raw-time',
  Buffer.from([0, 255]),
  9223372036854775807n,
])('retains native raw active timestamp %s, including safe-integer mode', (time) => {
  insert(db, { id: null, created_at: time, updated_at: time })
  compare()
  db.defaultSafeIntegers(true)
  compare()
  db.defaultSafeIntegers(false)
  db.prepare('UPDATE user_scripts SET deleted_at=?').run(time)
  compare()
  expect(getAllScripts()).toEqual([])
})
it.each([-1, 0, 1, 2, '1', 'text'])(
  'keeps enabled affinity %s and strict flag mapping',
  (enabled) => {
    insert(db, { enabled, auto_update_enabled: 1, noframes: 1 })
    compare()
    expect(getEnabledScripts()).toHaveLength(enabled === 1 || enabled === '1' ? 1 : 0)
    db.defaultSafeIntegers(true)
    compare()
    expect(getAllScripts()[0]).toMatchObject({
      enabled: false,
      auto_update_enabled: false,
      noframes: false,
    })
  },
)
it('keeps metadata JSON raw and never invokes parsing', () => {
  for (const key of JSON_KEYS) {
    const values =
      key === 'match_urls_json' || key === 'site_ids_json'
        ? ['', '{', 'null', '{}', 0, Buffer.from('blob')]
        : ['[]', '[1,false,null,{},[],"same","same"]']
    for (const value of values) {
      db.exec('DELETE FROM user_scripts')
      insert(db, { [key]: value })
      compare()
    }
  }
  const parse = vi.spyOn(JSON, 'parse').mockImplementation(() => {
    throw new Error('unexpected parse')
  })
  getAllScripts()
  getEnabledScripts()
  expect(parse).not.toHaveBeenCalled()
})
it.each(['prepare', 'all'] as const)('preserves %s error identity without mapping', (stage) => {
  insert(db)
  const normalize = vi.spyOn(mapper, 'normalizeUserScriptRow')
  for (const kind of ['all', 'enabled'] as const) {
    compareLists(db, kind, undefined, { stage, error: { stage } })
    compareLists(db, kind, kind === 'all' ? getAllScripts : getEnabledScripts, {
      stage,
      error: { stage },
    })
  }
  expect(normalize).not.toHaveBeenCalled()
})
it('acquires before prepare and materializes the complete list before any mapper call', () => {
  insert(db)
  insert(db, { id: null, identity_name: 'second' })
  const trace: string[] = []
  vi.mocked(connection.getDb).mockImplementation(() => {
    trace.push('getDb')
    return db
  })
  const originalPrepare = db.prepare.bind(db)
  vi.spyOn(db, 'prepare').mockImplementation((query) => {
    trace.push('prepare')
    const statement = originalPrepare(query)
    const all = statement.all.bind(statement)
    vi.spyOn(statement, 'all').mockImplementation((...args: unknown[]) => {
      expect(args).toEqual([])
      trace.push('all:start')
      const result = all(...args)
      trace.push('all:end')
      return result
    })
    return statement
  })
  const originalMapper = mapper.normalizeUserScriptRow
  vi.spyOn(mapper, 'normalizeUserScriptRow').mockImplementation((row) => {
    trace.push('map')
    return originalMapper(row)
  })
  getAllScripts()
  expect(trace).toEqual(['getDb', 'prepare', 'all:start', 'all:end', 'map', 'map'])
  const failure = { acquisition: true }
  vi.mocked(connection.getDb).mockImplementation(() => {
    throw failure
  })
  expect(() => getEnabledScripts()).toThrow(failure)
})
it('preserves savepoint/rollback/query_only and readonly reads', () => {
  db.exec('BEGIN')
  insert(db)
  db.exec('SAVEPOINT nested')
  insert(db, { id: null, identity_name: 'nested' })
  compare()
  db.exec('ROLLBACK TO nested; RELEASE nested')
  expect(getAllScripts()).toHaveLength(1)
  compare()
  db.exec('ROLLBACK')
  expect(getAllScripts()).toEqual([])
  insert(db)
  db.pragma('query_only=ON')
  compare()
  current = new Database(db.serialize(), { readonly: true })
  handles.push(current)
  expect(() => current.exec('DELETE FROM user_scripts')).toThrow()
  compare()
})
it('uses the current/explicit handle after close and replacement', () => {
  insert(db)
  db.close()
  compareLists(db, 'all')
  compareLists(db, 'enabled')
  expect(() => getAllScripts()).toThrow()
  current = new Database(':memory:')
  current.exec(baseline)
  expect(getAllScripts()).toEqual([])
  insert(current, { id: 'replacement' })
  compare()
})
it('does not call lifecycle, write, transaction or handle configuration APIs', () => {
  insert(db)
  for (const name of [
    'exec',
    'pragma',
    'close',
    'transaction',
    'backup',
    'defaultSafeIntegers',
  ] as const) {
    vi.spyOn(db, name).mockImplementation(() => {
      throw new Error(`unexpected ${name}`)
    })
  }
  getAllScripts()
  getEnabledScripts()
})
it('demonstrates the unreachable deleted_at raw decoder through a labeled materialization seam', () => {
  insert(db)
  const raw = oldListUserScriptRows(db)[0]
  const prepare = db.prepare.bind(db)
  vi.spyOn(db, 'prepare').mockImplementation((query) => {
    const statement = prepare(query)
    vi.spyOn(statement, 'all').mockReturnValue([
      RAW_KEYS.map((key) => (key === 'deleted_at' ? 2n : raw[key])),
    ])
    return statement
  })
  expect(listUserScriptRows(db)[0].deleted_at).toBe(2n)
  expect(listEnabledUserScriptRows(db)[0].deleted_at).toBe(2n)
  expect(() =>
    createDrizzleClient(db)
      .select({
        ...getTableColumns(userScripts),
        created_at: sql`${userScripts.created_at}`,
        updated_at: sql`${userScripts.updated_at}`,
      })
      .from(userScripts)
      .where(isNull(userScripts.deleted_at))
      .prepare()
      .all(),
  ).toThrow(TypeError)
})
it('negative controls reject Date/Boolean mapping, hidden null filtering and newly bound enabled1', () => {
  insert(db, { id: null, created_at: 0, noframes: 1 })
  const old = createUserScriptListOracle({ getDb: () => db })
  expect(getAllScripts().filter((row) => row.id !== null)).not.toEqual(old.getAllScripts())
  expect(createDrizzleClient(db).select().from(userScripts).all()).not.toEqual(
    oldListUserScriptRows(db),
  )
  db.defaultSafeIntegers(true)
  expect(Boolean(oldListUserScriptRows(db)[0].enabled)).not.toBe(getAllScripts()[0].enabled)
  db.defaultSafeIntegers(false)
  const bound = observe(db, () =>
    createDrizzleClient(db)
      .select()
      .from(userScripts)
      .where(eq(userScripts.enabled, 1))
      .prepare()
      .all(),
  )
  expect(bound.args).toEqual([[1]])
  expect(bound.args).not.toEqual([[]])
})
it('qualifies extra and missing non-predicate DDL without weakening the SELECT-star oracle', () => {
  insert(db)
  db.exec('ALTER TABLE user_scripts ADD COLUMN external_column TEXT')
  expect(oldListUserScriptRows(db)[0]).toHaveProperty('external_column', null)
  expect(listUserScriptRows(db)[0]).not.toHaveProperty('external_column')
  db.exec('ALTER TABLE user_scripts RENAME COLUMN description TO external_description')
  expect(oldListUserScriptRows(db)[0]).toHaveProperty('external_description', null)
  expect(() => listUserScriptRows(db)).toThrow()
})
it.each(['table', 'id', 'deleted_at', 'created_at', 'enabled'])(
  'keeps preparation-stage errors for damaged %s',
  (column) => {
    db.exec(
      column === 'table'
        ? 'DROP TABLE user_scripts'
        : `ALTER TABLE user_scripts RENAME COLUMN ${column} TO external_column`,
    )
    compareLists(db, column === 'enabled' ? 'enabled' : 'all', undefined, undefined, true)
  },
)
