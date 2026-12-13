import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { test } from 'node:test'
import type Database from 'better-sqlite3'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { runUserScriptTransaction } from '../../electron/db/repositories/userScript/mutations'
import {
  upsertUserScriptResource,
  type UserScriptResourceWriteInput,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import { emitDataChanged } from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import {
  NOW,
  UUID,
  attempt,
  comparable,
  compareNative,
  nativeSuite,
  openTemplate,
  succeeded,
  tracked,
  type NativeObservation,
  type NativeScenario,
} from './user-script-runtime-native-fixture'
import {
  DRIZZLE_INSERT,
  DRIZZLE_LOOKUP,
  DRIZZLE_UPDATE,
  createUserScriptResourceUpsertOracle,
} from './user-script-resource-upsert-oracle'

const FETCHED = 1_760_000_000_456
const SOURCE = 'https://example.test/logo.png'
const LOGO = Buffer.from([137, 80, 78, 71])
const RESOURCES = 'SELECT * FROM user_script_resources ORDER BY rowid'
type Upsert = (input: UserScriptResourceWriteInput) => string | null
type ResourceRow = Record<string, unknown> & {
  id: unknown
  resource_key: string
  updated_at: number
}
type Scenario = NativeScenario & { upsert: Upsert }
const NOTIFIED = { tables: ['scripts'], inTransaction: false }

function input(
  overrides: Partial<UserScriptResourceWriteInput> = {},
): UserScriptResourceWriteInput {
  return {
    scriptId: 'script',
    kind: 'resource',
    key: 'logo',
    declarationOrder: 5,
    sourceUrl: SOURCE,
    content: new Uint8Array([137, 80, 78, 71]),
    contentEncoding: 'binary',
    contentType: 'image/png',
    integrity: 'sha256-synthetic',
    fetchedAt: FETCHED,
    ...overrides,
  }
}
function upsertFor(original: boolean): Upsert {
  return original
    ? createUserScriptResourceUpsertOracle({
        getDb,
        emitDataChanged,
        nowMillis,
        randomUUID: crypto.randomUUID,
      }).upsertUserScriptResource
    : upsertUserScriptResource
}
function rows(scenario: NativeScenario): ResourceRow[] {
  return scenario.peek<Database.Statement<[], ResourceRow>>(RESOURCES).all()
}
function resources(observation: NativeObservation): ResourceRow[] {
  return observation.state.tables['user_script_resources'] as ResourceRow[]
}
function compare(
  operation: (scenario: Scenario) => unknown,
  setup?: (db: Database.Database) => void,
) {
  return compareNative({
    setup,
    run: (scenario) => operation({ ...scenario, upsert: upsertFor(scenario.original) }),
  })
}

nativeSuite({
  root: 'user-script-resource-upsert-native',
  tables: [
    'user_script_values',
    'user_scripts',
    'user_script_resources',
    'user_script_host_permissions',
    'user_script_update_state',
    'proof_audit',
  ],
  seed: (db) => {
    for (const [id, deleted] of [
      ['script', null],
      ['sibling', null],
      ['deleted', 0],
    ] as const) {
      db.prepare(
        `INSERT INTO user_scripts (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at,deleted_at) VALUES (?,?,'resource-upsert-native',?,'[]','',0,1,?)`,
      ).run(id, id, id, deleted)
    }
    for (const [id, scriptId, kind, key, order] of [
      [null, 'script', 'resource', 'legacy-null', 0],
      ['', 'script', 'resource', 'legacy-empty', 1],
      ['sibling-row', 'sibling', 'resource', 'logo', 5],
      ['deleted-row', 'deleted', 'require', 'lib', 0],
    ] as const) {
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
        `https://example.invalid/${key}`,
        Buffer.from('stale'),
        'binary',
      )
    }
    db.exec(`INSERT INTO user_script_values (id,script_id,value_key,value_json,created_at,updated_at) VALUES ('value','script','key','{"keep":true}',0,1);
      INSERT INTO user_script_update_state (script_id,updated_at) VALUES ('script',0);
      CREATE TABLE proof_audit (message TEXT NOT NULL);`)
  },
})

test('native insert then update writes both kinds with the same rows, bindings and notifications', () => {
  for (const kind of ['require', 'resource'] as const) {
    const observed = compare(({ upsert, ...scenario }) => {
      const created = upsert(input({ kind, key: 'fresh' }))
      const inserted = rows(scenario).find((row) => row.resource_key === 'fresh')
      const updated = upsert(
        input({ kind, key: 'fresh', declarationOrder: 6, content: new Uint8Array([1, 2]) }),
      )
      return {
        created,
        updated,
        inserted,
        rows: rows(scenario).length,
        isUuid: typeof created === 'string' && UUID.test(created),
      }
    })
    assert.deepEqual(succeeded(observed), {
      created: '<generated>',
      updated: '<generated>',
      isUuid: true,
      inserted: {
        id: '<generated>',
        script_id: 'script',
        resource_kind: kind,
        resource_key: 'fresh',
        declaration_order: 5,
        source_url: SOURCE,
        content_blob: LOGO,
        content_encoding: 'binary',
        content_type: 'image/png',
        integrity: 'sha256-synthetic',
        fetched_at: FETCHED,
        created_at: NOW,
        updated_at: NOW,
      },
      rows: 5,
    })
    assert.deepEqual(observed.events, [NOTIFIED, NOTIFIED])
  }
})

test('native hands the Drizzle-built lookup, insert and update to the driver in call order', () => {
  // Padded on purpose: the source URL is bound and stored exactly as it was passed. The
  // row is read between the two calls, because the update stores an unpadded URL.
  const padded = ` ${SOURCE} `
  const observed = compare(({ upsert, ...scenario }) => {
    upsert(input({ key: 'fresh', sourceUrl: padded }))
    const inserted = rows(scenario).find((row) => row.resource_key === 'fresh')
    return { inserted, updated: upsert(input({ key: 'fresh', declarationOrder: 6 })) }
  })
  assert.deepEqual(observed.trace, [
    'clock',
    'prepare',
    'get',
    'uuid',
    'prepare',
    'run',
    'event',
    'clock',
    'prepare',
    'get',
    'prepare',
    'run',
    'event',
  ])
  assert.deepEqual(observed.sql, [DRIZZLE_LOOKUP, DRIZZLE_INSERT, DRIZZLE_LOOKUP, DRIZZLE_UPDATE])
  assert.deepEqual(observed.bindings[1], [
    '<generated>',
    'script',
    'resource',
    'fresh',
    5,
    padded,
    LOGO,
    'binary',
    'image/png',
    'sha256-synthetic',
    FETCHED,
    NOW,
    NOW,
  ])
  assert.equal(succeeded<{ inserted: ResourceRow }>(observed).inserted.source_url, padded)
  assert.deepEqual(observed.bindings[3], [
    6,
    SOURCE,
    LOGO,
    'binary',
    'image/png',
    'sha256-synthetic',
    FETCHED,
    NOW,
    '<generated>',
  ])
  assert.deepEqual(observed.events, [NOTIFIED, NOTIFIED])
})

test('native legacy NULL and empty child IDs keep the update branch and its zero-row semantics', () => {
  const observed = compare(({ upsert, ...scenario }) => {
    const before = rows(scenario)
    const nullId = upsert(input({ key: 'legacy-null' }))
    const emptyId = upsert(input({ key: 'legacy-empty' }))
    return { nullId, emptyId, before, after: rows(scenario) }
  })
  assert.deepEqual(observed.bindings[1]?.at(-1), null)
  assert.deepEqual(observed.bindings[3]?.at(-1), '')
  const { nullId, emptyId, before, after } = succeeded<{
    nullId: unknown
    emptyId: unknown
    before: ResourceRow[]
    after: ResourceRow[]
  }>(observed)
  assert.equal(nullId, null)
  assert.equal(emptyId, '')
  assert.deepEqual(after[0], before[0])
  assert.deepEqual(after[1], {
    ...before[1],
    declaration_order: 5,
    source_url: SOURCE,
    content_blob: LOGO,
    content_type: 'image/png',
    integrity: 'sha256-synthetic',
    fetched_at: FETCHED,
    updated_at: NOW,
  })
  assert.deepEqual(observed.events, [NOTIFIED, NOTIFIED])
})

test('native soft-deleted parent is not filtered out of the lookup', () => {
  const observed = compare(({ upsert }) => ({
    updated: upsert(input({ scriptId: 'deleted', kind: 'require', key: 'lib' })),
    inserted: upsert(input({ scriptId: 'deleted', key: 'fresh' })),
  }))
  assert.deepEqual(succeeded(observed), { updated: 'deleted-row', inserted: '<generated>' })
  assert.deepEqual(observed.trace, [
    'clock',
    'prepare',
    'get',
    'prepare',
    'run',
    'event',
    'clock',
    'prepare',
    'get',
    'uuid',
    'prepare',
    'run',
    'event',
  ])
  assert.deepEqual(observed.sql, [DRIZZLE_LOOKUP, DRIZZLE_UPDATE, DRIZZLE_LOOKUP, DRIZZLE_INSERT])
  assert.deepEqual(
    resources(observed)
      .filter((row) => row.script_id === 'deleted')
      .map((row) => [row.id, row.resource_key, row.declaration_order, row.updated_at]),
    [
      ['deleted-row', 'lib', 5, NOW],
      ['<generated>', 'fresh', 5, NOW],
    ],
  )
  // The first call updates in place, so only the second adds a row to the four seeded.
  assert.equal(resources(observed).length, 5)
})

test('native constraints surface identical errors and effects: UNIQUE, foreign key, trigger ABORT and IGNORE', () => {
  const unique = compare(({ upsert }) => upsert(input({ key: 'clash', declarationOrder: 0 })))
  assert.equal(unique.value.ok, false)
  assert.match(
    String((unique.value.error as { message: string }).message),
    /UNIQUE constraint failed/,
  )
  assert.deepEqual(unique.events, [])

  const foreign = compare(({ upsert }) => upsert(input({ scriptId: 'missing', key: 'orphan' })))
  assert.deepEqual(foreign.value, {
    ok: false,
    error: {
      name: 'SqliteError',
      message: 'FOREIGN KEY constraint failed',
      code: 'SQLITE_CONSTRAINT_FOREIGNKEY',
    },
  })
  assert.deepEqual(foreign.events, [])

  const aborted = compare(
    ({ upsert }) => upsert(input({ key: 'refused' })),
    (db) =>
      db.exec(
        "CREATE TRIGGER refuse_insert BEFORE INSERT ON user_script_resources BEGIN INSERT INTO proof_audit VALUES ('attempt'); SELECT RAISE(ABORT,'insert refused'); END",
      ),
  )
  assert.deepEqual(aborted.value, {
    ok: false,
    error: { name: 'SqliteError', message: 'insert refused', code: 'SQLITE_CONSTRAINT_TRIGGER' },
  })
  assert.deepEqual(aborted.state.tables['proof_audit'], [])
  assert.equal(resources(aborted).length, 4)

  const refused = compare(
    ({ upsert }) => upsert(input({ key: 'legacy-empty', declarationOrder: 1 })),
    (db) =>
      db.exec(
        "CREATE TRIGGER refuse_update BEFORE UPDATE ON user_script_resources BEGIN SELECT RAISE(ABORT,'update refused'); END",
      ),
  )
  assert.deepEqual(refused.value, {
    ok: false,
    error: { name: 'SqliteError', message: 'update refused', code: 'SQLITE_CONSTRAINT_TRIGGER' },
  })
  assert.equal(resources(refused).find((row) => row.resource_key === 'legacy-empty')?.updated_at, 1)
  assert.deepEqual(refused.events, [])

  const ignored = compare(
    ({ upsert }) => upsert(input({ key: 'legacy-empty', declarationOrder: 1 })),
    (db) =>
      db.exec(
        'CREATE TRIGGER skip_update BEFORE UPDATE ON user_script_resources BEGIN SELECT RAISE(IGNORE); END',
      ),
  )
  assert.deepEqual(succeeded(ignored), '')
  assert.equal(resources(ignored).find((row) => row.resource_key === 'legacy-empty')?.updated_at, 1)
  assert.deepEqual(ignored.events, [NOTIFIED])
})

test('native outer transaction buffers the notification until commit and discards it on rollback', () => {
  const committed = compare(({ upsert, ...scenario }) =>
    runUserScriptTransaction(() => {
      upsert(input({ key: 'fresh' }))
      scenario.marks.push(scenario.db.inTransaction, scenario.events.length, rows(scenario).length)
      return true
    }),
  )
  assert.deepEqual(succeeded(committed), true)
  assert.deepEqual(committed.marks, [true, 0, 5])
  assert.deepEqual(committed.events, [NOTIFIED])
  assert.equal(resources(committed).length, 5)
  const rolledBack = compare(({ upsert, ...scenario }) =>
    runUserScriptTransaction(() => {
      upsert(input({ key: 'fresh' }))
      scenario.marks.push(scenario.db.inTransaction, scenario.events.length, rows(scenario).length)
      throw new Error('outer rollback')
    }),
  )
  assert.deepEqual(rolledBack.value, {
    ok: false,
    error: { name: 'Error', message: 'outer rollback', code: undefined },
  })
  assert.deepEqual(rolledBack.marks, [true, 0, 5])
  assert.deepEqual(rolledBack.events, [])
  assert.equal(resources(rolledBack).length, 4)
})

test('native closed, reopened and replaced handles stay owned by the connection lifecycle', () => {
  const { db, file } = openTemplate()
  closeDb()
  const errors = [false, true].map((original) =>
    comparable(attempt(() => upsertFor(original)(input({ key: 'fresh' })))),
  )
  assert.equal(errors[0]?.ok, false)
  assert.deepEqual(errors[0], errors[1])
  const reopened = tracked(initDbAtPath(file))
  assert.notEqual(reopened, db)
  assert.match(upsertUserScriptResource(input({ key: 'fresh' })) ?? '', UUID)
  assert.equal(reopened.prepare<[], ResourceRow>(RESOURCES).all().length, 5)
  closeDb()
  assert.equal(reopened.open, false)
  const replacement = openTemplate().db
  assert.notEqual(replacement, reopened)
  assert.match(upsertUserScriptResource(input({ key: 'fresh' })) ?? '', UUID)
  assert.equal(replacement.prepare<[], ResourceRow>(RESOURCES).all().length, 5)
  closeDb()
  assert.equal(db.open, false)
})
