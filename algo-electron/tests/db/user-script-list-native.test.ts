import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import Database from 'better-sqlite3'
import { and, eq, getTableColumns, isNull } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { getAllScripts, getEnabledScripts } from '../../electron/db/repositories/userScript/queries'
import { listUserScriptRows } from '../../electron/db/repositories/userScript/lists'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import { oldListUserScriptRows } from './user-script-list-oracle'
import { compareLists, insert, JSON_KEYS, observe, snapshot } from './user-script-list-fixture'

const root = path.resolve('tmp', 'user-script-list-native')
let run: string
let db: Database.Database
function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}
function compare(): void {
  compareLists(db, 'all')
  compareLists(db, 'enabled')
  compareLists(db, 'all', getAllScripts)
  compareLists(db, 'enabled', getEnabledScripts)
}
before(() => {
  assert.ok(process.versions.electron)
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  noLinks(root)
  fs.mkdirSync(root, { recursive: true })
  run = fs.mkdtempSync(path.join(root, 'case-'))
  noLinks(run)
  assert.equal(path.dirname(fs.realpathSync.native(run)), fs.realpathSync.native(root))
  db = initDbAtPath(path.join(run, 'service.sqlite'))
  console.log(
    JSON.stringify({
      run,
      electron: process.versions.electron,
      node: process.versions.node,
      modules: process.versions.modules,
      sqlite: db.prepare('SELECT sqlite_version() AS version').get(),
    }),
  )
})
beforeEach(() => {
  db.defaultSafeIntegers(false)
  db.pragma('query_only=OFF')
  db.exec('DELETE FROM user_scripts')
})
after(() => {
  closeDb()
  console.log(`[EVIDENCE] Native user-script list fixtures retained: ${run}`)
})

test('native all/enabled raw27 and mapped27 preserve order, nullable identities and indexed ties', () => {
  compare()
  for (const [index, id] of ['z', null, 'a', null, '', 'null', ' ', '中文😀', 'x\0y'].entries()) {
    insert(db, {
      id,
      identity_name: `identity-${index}`,
      created_at: index < 4 ? 4 : 0,
      enabled: index % 3 === 0 ? 0 : 1,
    })
  }
  insert(db, { id: 'deleted', identity_name: 'deleted', deleted_at: 0, created_at: -10 })
  compare()
  assert.equal(getAllScripts().length, 9)
  assert.equal(getAllScripts().filter((row) => row.id === null).length, 2)
  assert.equal(
    getEnabledScripts().every((row) => row.enabled),
    true,
  )
  assert.deepEqual(
    getAllScripts()
      .slice(-4)
      .map((row) => row.id),
    [null, null, 'a', 'z'],
  )
  assert.equal(
    db.prepare("SELECT name FROM sqlite_schema WHERE name LIKE 'user_scripts_active_%unique'").all()
      .length,
    2,
  )
})

test('native raw created/updated scalar diagnostics and deleted_at exclusion', () => {
  for (const time of [
    0,
    -1,
    0.25,
    Number.MAX_SAFE_INTEGER,
    8640000000000001,
    Number.MAX_VALUE,
    Infinity,
    -Infinity,
    '',
    'text-time',
    Buffer.from([0, 255]),
    9223372036854775807n,
  ]) {
    db.defaultSafeIntegers(false)
    db.exec('DELETE FROM user_scripts')
    insert(db, { id: null, created_at: time, updated_at: time })
    compare()
    db.defaultSafeIntegers(true)
    compare()
    db.defaultSafeIntegers(false)
    db.prepare('UPDATE user_scripts SET deleted_at=?').run(time)
    compare()
    assert.deepEqual(getAllScripts(), [])
  }
})

test('native strict flags preserve numeric affinity, non-one enabled exclusion and safe integers', () => {
  for (const enabled of [-1, 0, 1, 2, '1', 'text']) {
    db.defaultSafeIntegers(false)
    db.exec('DELETE FROM user_scripts')
    insert(db, { enabled, auto_update_enabled: 1, noframes: 1 })
    compare()
    assert.equal(getEnabledScripts().length, enabled === 1 || enabled === '1' ? 1 : 0)
    db.defaultSafeIntegers(true)
    compare()
    assert.equal(getAllScripts()[0].enabled, false)
    assert.equal(getAllScripts()[0].auto_update_enabled, false)
    assert.equal(getAllScripts()[0].noframes, false)
  }
})

test('native repository leaves all metadata JSON uninterpreted', () => {
  for (const key of JSON_KEYS) {
    const values =
      key === 'match_urls_json' || key === 'site_ids_json'
        ? ['', '@bad', '{', 'null', '{}', '1', Buffer.from('blob'), 0]
        : ['[]', '["",1,false,null,{},[],"same","same"]']
    for (const value of values) {
      db.exec('DELETE FROM user_scripts')
      insert(db, { [key]: value })
      compare()
    }
  }
})

test('native prepare/all sentinels and zero bindings are unchanged', () => {
  insert(db)
  for (const stage of ['prepare', 'all'] as const) {
    const error = { stage }
    for (const kind of ['all', 'enabled'] as const) {
      compareLists(db, kind, undefined, { stage, error })
      compareLists(db, kind, kind === 'all' ? getAllScripts : getEnabledScripts, { stage, error })
    }
  }
})

test('native list reads preserve complete DB state and never parse, clock or notify', () => {
  insert(db)
  const state = snapshot(db)
  const events: unknown[] = []
  const off = subscribeDataChanges((event) => events.push(event))
  const parse = JSON.parse
  const now = Date.now
  JSON.parse = () => {
    throw new Error('unexpected parse')
  }
  Date.now = () => {
    throw new Error('unexpected clock')
  }
  try {
    getAllScripts()
    getEnabledScripts()
  } finally {
    JSON.parse = parse
    Date.now = now
    off()
  }
  assert.deepEqual(events, [])
  assert.deepEqual(snapshot(db), state)
})

test('native transaction/savepoint/query_only/readonly and close-reopen use the current handle', () => {
  db.exec('BEGIN')
  insert(db)
  compare()
  db.exec('SAVEPOINT nested')
  insert(db, { id: null, identity_name: 'nested' })
  compare()
  db.exec('ROLLBACK TO nested; RELEASE nested')
  assert.equal(getAllScripts().length, 1)
  compare()
  db.exec('ROLLBACK')
  assert.deepEqual(getAllScripts(), [])
  insert(db)
  db.pragma('query_only=ON')
  compare()
  const readonly = new Database(path.join(run, 'service.sqlite'), { readonly: true })
  try {
    assert.throws(() => readonly.exec('DELETE FROM user_scripts'))
    compareLists(readonly, 'all')
    compareLists(readonly, 'enabled')
  } finally {
    readonly.close()
  }
  const previous = db
  closeDb()
  compareLists(previous, 'all')
  assert.throws(getAllScripts)
  db = initDbAtPath(path.join(run, 'replacement.sqlite'))
  assert.equal(getDb(), db)
  assert.deepEqual(getAllScripts(), [])
  insert(db, { id: 'replacement' })
  compare()
})

test('native negative controls detect null filtering, Date mapping, flag coercion and a bound enabled1', () => {
  insert(db, { id: null, created_at: 0, noframes: 1 })
  const expected = oldListUserScriptRows(db)
  assert.notDeepEqual(
    listUserScriptRows(db).filter((row) => row.id !== null),
    expected,
  )
  const decoded = createDrizzleClient(db)
    .select(getTableColumns(userScripts))
    .from(userScripts)
    .all()
  assert.notDeepEqual(decoded, expected)
  db.defaultSafeIntegers(true)
  assert.notEqual(Boolean(oldListUserScriptRows(db)[0].enabled), getAllScripts()[0].enabled)
  db.defaultSafeIntegers(false)
  const bound = observe(db, () =>
    createDrizzleClient(db)
      .select()
      .from(userScripts)
      .where(and(eq(userScripts.enabled, 1), isNull(userScripts.deleted_at)))
      .prepare()
      .all(),
  )
  assert.deepEqual(bound.args, [[1]])
  assert.notDeepEqual(bound.args, [[]])
})

test('native altered extra-column DDL is explicitly outside frozen030 projection equivalence', () => {
  const altered = new Database(':memory:')
  try {
    altered.exec(fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8'))
    altered.exec('ALTER TABLE user_scripts ADD COLUMN external_column TEXT')
    insert(altered)
    assert.equal(Object.hasOwn(oldListUserScriptRows(altered)[0], 'external_column'), true)
    assert.equal(Object.hasOwn(listUserScriptRows(altered)[0], 'external_column'), false)
  } finally {
    altered.close()
  }
})
