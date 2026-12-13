import crypto from 'node:crypto'
import type Database from 'better-sqlite3'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { runUserScriptTransaction } from '../../electron/db/repositories/userScript/mutations'
import {
  upsertUserScriptResource,
  type UserScriptResourceWriteInput,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import * as dataEvents from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import {
  NOW,
  attempt,
  compare,
  errorInfo,
  initialize,
  seedResource,
  seedScript,
  type Scenario,
} from './user-script-runtime-fixture'
import {
  DRIZZLE_INSERT,
  DRIZZLE_LOOKUP,
  DRIZZLE_UPDATE,
  createUserScriptResourceUpsertOracle,
} from './user-script-resource-upsert-oracle'

const UUID = '00000000-0000-4000-8000-000000000001'
const SOURCE = 'https://example.test/logo.png'
const FETCHED = 1_760_000_000_456
const LOGO = Buffer.from([137, 80, 78, 71])
const INSERT_TRACE = ['getDb', 'clock', 'prepare', 'get', 'uuid', 'prepare', 'run', 'event']
const UPDATE_TRACE = ['getDb', 'clock', 'prepare', 'get', 'prepare', 'run', 'event']
const SEED_SOURCE = 'https://synthetic.invalid/resource/logo'
const UPDATING_ROW = {
  id: 'existing',
  script_id: 'script',
  resource_kind: 'resource',
  resource_key: 'logo',
  declaration_order: 3,
  source_url: SOURCE,
  content_blob: LOGO,
  content_encoding: 'binary',
  content_type: 'image/png',
  integrity: 'sha256-synthetic',
  fetched_at: FETCHED,
  created_at: 5,
  updated_at: NOW,
}
const INSERTED_ROW = { ...UPDATING_ROW, id: UUID, created_at: NOW }
// What seedResource writes: untouched by an aborted or zero-row update.
const SEEDED_ROW = {
  id: 'existing',
  script_id: 'script',
  resource_kind: 'resource',
  resource_key: 'logo',
  declaration_order: 1,
  source_url: SEED_SOURCE,
  content_blob: Buffer.from([0, 255, 13, 10]),
  content_encoding: 'binary',
  content_type: null,
  integrity: null,
  fetched_at: null,
  created_at: 5,
  updated_at: 6,
}
type ResourceRow = Record<string, unknown>

function input(
  overrides: Partial<UserScriptResourceWriteInput> = {},
): UserScriptResourceWriteInput {
  return {
    scriptId: 'script',
    kind: 'resource',
    key: 'logo',
    declarationOrder: 0,
    sourceUrl: SOURCE,
    content: new Uint8Array([137, 80, 78, 71]),
    contentEncoding: 'binary',
    contentType: 'image/png',
    integrity: 'sha256-synthetic',
    fetchedAt: FETCHED,
    ...overrides,
  }
}

function upsert(s: Scenario) {
  return s.original
    ? createUserScriptResourceUpsertOracle({
        getDb: connection.getDb,
        emitDataChanged: (tables) => dataEvents.emitDataChanged(tables),
        nowMillis,
        randomUUID: crypto.randomUUID,
      }).upsertUserScriptResource
    : upsertUserScriptResource
}

function seedExisting(db: Database.Database): void {
  seedScript(db, 'script')
  seedResource(db, {
    id: 'existing',
    scriptId: 'script',
    key: 'logo',
    order: 1,
    createdAt: 5,
    updatedAt: 6,
  })
}

// Observed through peek(), so the test's own reads never enter the recorded trace.
function rows(s: Scenario): ResourceRow[] {
  return s
    .peek<Database.Statement<[], ResourceRow>>('SELECT * FROM user_script_resources ORDER BY rowid')
    .all()
}

// Lets the call throw inside the scenario and reports the native error with the leftover rows.
function failing(s: Scenario, value: UserScriptResourceWriteInput) {
  try {
    upsert(s)(value)
  } catch (error) {
    return { error: errorInfo(error), rows: rows(s) }
  }
  throw new Error('expected the upsert to fail')
}

describe('upsertUserScriptResource', () => {
  it('keeps the public input and truthfully declares the nullable return', () => {
    expectTypeOf(upsertUserScriptResource).toEqualTypeOf<
      (input: UserScriptResourceWriteInput) => string | null
    >()
  })

  // The differential cases accept either wording on purpose. This one pins what production
  // hands to the native driver, so routing back to the former raw SQL cannot stay green.
  it('hands the three Drizzle-built statements to the native driver', () => {
    const db = initialize()
    try {
      seedScript(db, 'script')
      vi.spyOn(connection, 'getDb').mockImplementation(() => db)
      const statements: string[] = []
      const nativePrepare = db.prepare.bind(db)
      vi.spyOn(db, 'prepare').mockImplementation((query) => {
        statements.push(query)
        return nativePrepare(query)
      })
      upsertUserScriptResource(input())
      upsertUserScriptResource(input({ declarationOrder: 2 }))
      upsertUserScriptResource(input({ key: 'other' }))
      expect(statements).toEqual([
        DRIZZLE_LOOKUP,
        DRIZZLE_INSERT,
        DRIZZLE_LOOKUP,
        DRIZZLE_UPDATE,
        DRIZZLE_LOOKUP,
        DRIZZLE_INSERT,
      ])
    } finally {
      vi.restoreAllMocks()
      db.close()
    }
  })

  it('inserts a missing resource with thirteen raw bindings, one clock read and one UUID', () => {
    const { production } = compare({
      setup: (db) => seedScript(db, 'script'),
      run: (s) => ({ id: upsert(s)(input()), rows: rows(s) }),
    })
    expect(production.trace).toEqual(INSERT_TRACE)
    expect(production.events).toEqual([{ tables: ['scripts'] }])
    expect(production.calls.map((call) => call.method)).toEqual(['get', 'run'])
    expect(production.calls[0]?.args).toEqual(['script', 'resource', 'logo'])
    expect(production.calls[1]?.args).toEqual([
      UUID,
      'script',
      'resource',
      'logo',
      0,
      SOURCE,
      LOGO,
      'binary',
      'image/png',
      'sha256-synthetic',
      FETCHED,
      NOW,
      NOW,
    ])
    expect(production.result).toEqual({
      ok: true,
      value: {
        id: UUID,
        rows: [
          {
            id: UUID,
            script_id: 'script',
            resource_kind: 'resource',
            resource_key: 'logo',
            declaration_order: 0,
            source_url: SOURCE,
            content_blob: LOGO,
            content_encoding: 'binary',
            content_type: 'image/png',
            integrity: 'sha256-synthetic',
            fetched_at: FETCHED,
            created_at: NOW,
            updated_at: NOW,
          },
        ],
      },
    })
  })

  it.each([
    { label: 'omitted content and optional fields', content: undefined, stored: null },
    { label: 'null content and optional fields', content: null, stored: null },
    { label: 'empty content', content: new Uint8Array(), stored: Buffer.alloc(0) },
  ])('inserts $label with the native defaults', ({ content, stored }) => {
    const { production } = compare({
      setup: (db) => seedScript(db, 'script'),
      run: (s) => ({
        id: upsert(s)(
          input({
            content,
            contentEncoding: undefined,
            contentType: undefined,
            integrity: undefined,
            fetchedAt: undefined,
          }),
        ),
        row: rows(s)[0],
      }),
    })
    expect(production.calls[1]?.args).toEqual([
      UUID,
      'script',
      'resource',
      'logo',
      0,
      SOURCE,
      stored,
      'binary',
      null,
      null,
      null,
      NOW,
      NOW,
    ])
    expect(production.result).toEqual({
      ok: true,
      value: {
        id: UUID,
        row: expect.objectContaining({
          content_blob: stored,
          content_encoding: 'binary',
          content_type: null,
          integrity: null,
          fetched_at: null,
        }),
      },
    })
  })

  it('matches the identity on script, kind and key, then updates in place without a UUID', () => {
    const { production } = compare({
      setup: (db) => {
        seedScript(db, 'script')
        seedScript(db, 'sibling')
        seedResource(db, { id: 'sibling-row', scriptId: 'sibling', key: 'logo' })
        seedResource(db, { id: 'require-row', scriptId: 'script', kind: 'require', key: 'logo' })
        seedResource(db, {
          id: 'existing',
          scriptId: 'script',
          key: 'logo',
          order: 1,
          createdAt: 5,
          updatedAt: 6,
        })
      },
      run: (s) => ({ id: upsert(s)(input({ declarationOrder: 3 })), rows: rows(s) }),
    })
    expect(production.trace).toEqual(UPDATE_TRACE)
    expect(production.calls[0]?.args).toEqual(['script', 'resource', 'logo'])
    expect(production.calls[1]?.args).toEqual([
      3,
      SOURCE,
      LOGO,
      'binary',
      'image/png',
      'sha256-synthetic',
      FETCHED,
      NOW,
      'existing',
    ])
    expect(production.result).toEqual({
      ok: true,
      value: {
        id: 'existing',
        rows: [
          expect.objectContaining({ id: 'sibling-row' }),
          expect.objectContaining({ id: 'require-row' }),
          UPDATING_ROW,
        ],
      },
    })
  })

  // The lookup reads the resource table alone: a soft-deleted parent neither hides the
  // resource it already has nor stops a new one from being inserted.
  it.each([
    { label: 'updates the resource of', existing: true, id: 'existing', row: UPDATING_ROW },
    { label: 'inserts a resource for', existing: false, id: UUID, row: INSERTED_ROW },
  ])('$label a soft-deleted parent', ({ existing, id, row }) => {
    const { production } = compare({
      setup: (db) => {
        seedScript(db, 'script', 0)
        if (existing) {
          seedResource(db, {
            id: 'existing',
            scriptId: 'script',
            key: 'logo',
            order: 1,
            createdAt: 5,
            updatedAt: 6,
          })
        }
      },
      run: (s) => ({ id: upsert(s)(input({ declarationOrder: 3 })), rows: rows(s) }),
    })
    expect(production.trace).toEqual(existing ? UPDATE_TRACE : INSERT_TRACE)
    expect(production.calls[0]?.args).toEqual(['script', 'resource', 'logo'])
    expect(production.result).toEqual({ ok: true, value: { id, rows: [row] } })
    expect(production.events).toEqual([{ tables: ['scripts'] }])
  })

  // A NULL child ID can only come from legacy rows: equality with NULL changes no row, while
  // an empty-string ID is an ordinary value and does update its row. Both still notify.
  it.each([
    {
      id: null,
      changes: 0,
      updated: { ...SEEDED_ROW, id: null, declaration_order: 0, updated_at: 1 },
    },
    { id: '', changes: 1, updated: { ...UPDATING_ROW, id: '' } },
  ])('keeps the legacy $id child ID on the update branch', ({ id, changes, updated }) => {
    const { production } = compare({
      setup: (db) => {
        seedScript(db, 'script')
        seedResource(db, { id, scriptId: 'script', key: 'logo', createdAt: 5 })
      },
      run: (s) => ({
        id: upsert(s)(input({ declarationOrder: 3 })),
        changes: (s.calls[1]?.result as Database.RunResult).changes,
        row: rows(s)[0],
      }),
    })
    expect(production.trace).toEqual(UPDATE_TRACE)
    expect(production.calls[1]?.args?.at(-1)).toBe(id)
    expect(production.result).toEqual({ ok: true, value: { id, changes, row: updated } })
    expect(production.events).toEqual([{ tables: ['scripts'] }])
  })

  it.each([
    { field: 'scriptId', value: ' ' },
    { field: 'key', value: '' },
    { field: 'sourceUrl', value: '\t' },
  ])('rejects a blank $field before the connection, clock or any statement', ({ field, value }) => {
    const { production } = compare({
      setup: (db) => seedScript(db, 'script'),
      run: (s) => upsert(s)(input({ [field]: value })),
    })
    expect(production.trace).toEqual([])
    expect(production.result).toEqual({
      ok: false,
      error: {
        name: 'TypeError',
        message: `Userscript runtime ${field} must be a non-empty string`,
        constructor: 'TypeError',
      },
    })
  })

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects declarationOrder %s before the connection, clock or any statement',
    (declarationOrder) => {
      const { production } = compare({
        setup: (db) => seedScript(db, 'script'),
        run: (s) => upsert(s)(input({ declarationOrder })),
      })
      expect(production.trace).toEqual([])
      expect(production.result).toEqual({
        ok: false,
        error: {
          name: 'TypeError',
          message: 'Userscript resource declarationOrder must be a non-negative integer',
          constructor: 'TypeError',
        },
      })
    },
  )

  // requireNonEmpty trims only to reject: every binding keeps the string as it was passed.
  it('binds the original untrimmed script ID, key and source URL on both branches', () => {
    const padded = ` ${SOURCE} `
    const inserted = compare({
      setup: (db) => seedScript(db, ' script '),
      run: (s) => upsert(s)(input({ scriptId: ' script ', key: ' logo ', sourceUrl: padded })),
    }).production
    expect(inserted.calls[0]?.args).toEqual([' script ', 'resource', ' logo '])
    expect(inserted.calls[1]?.args).toEqual([
      UUID,
      ' script ',
      'resource',
      ' logo ',
      0,
      padded,
      LOGO,
      'binary',
      'image/png',
      'sha256-synthetic',
      FETCHED,
      NOW,
      NOW,
    ])
    const updated = compare({
      setup: seedExisting,
      run: (s) => upsert(s)(input({ sourceUrl: padded })),
    }).production
    expect(updated.trace).toEqual(UPDATE_TRACE)
    expect(updated.calls[1]?.args).toEqual([
      0,
      padded,
      LOGO,
      'binary',
      'image/png',
      'sha256-synthetic',
      FETCHED,
      NOW,
      'existing',
    ])
  })

  it.each([
    { first: 'scriptId', second: 'key', invalid: { scriptId: ' ', key: '' } },
    { first: 'scriptId', second: 'sourceUrl', invalid: { scriptId: ' ', sourceUrl: '' } },
    {
      first: 'scriptId',
      second: 'declarationOrder',
      invalid: { scriptId: ' ', declarationOrder: -1 },
    },
    { first: 'key', second: 'sourceUrl', invalid: { key: '', sourceUrl: '' } },
    { first: 'key', second: 'declarationOrder', invalid: { key: '', declarationOrder: -1 } },
    {
      first: 'sourceUrl',
      second: 'declarationOrder',
      invalid: { sourceUrl: '', declarationOrder: -1 },
    },
  ])('reports $first when it and $second are both invalid', ({ first, invalid }) => {
    const { production } = compare({
      setup: (db) => seedScript(db, 'script'),
      run: (s) => upsert(s)(input(invalid)),
    })
    expect(production.trace).toEqual([])
    expect(production.result).toEqual({
      ok: false,
      error: {
        name: 'TypeError',
        message: `Userscript runtime ${first} must be a non-empty string`,
        constructor: 'TypeError',
      },
    })
  })

  it.each(['get', 'run'] as const)(
    'propagates an injected %s failure without a later statement or notification',
    (method) => {
      const error = { sentinel: method }
      const { production } = compare({
        setup: (db) => seedScript(db, 'script'),
        run: (s) => {
          s.faults[method] = error
          return upsert(s)(input())
        },
      })
      expect(production.result).toEqual({ ok: false, error })
      expect(production.events).toEqual([])
      expect(production.trace).toEqual(
        method === 'get'
          ? ['getDb', 'clock', 'prepare', 'get']
          : ['getDb', 'clock', 'prepare', 'get', 'uuid', 'prepare', 'run'],
      )
    },
  )

  // The update branch fails the same way: at its run, with the stored row untouched.
  it('propagates an update failure without a notification and leaves the stored row', () => {
    const error = { sentinel: 'update run' }
    const injected = compare({
      setup: seedExisting,
      run: (s) => {
        s.faults.run = error
        return upsert(s)(input({ declarationOrder: 3 }))
      },
    }).production
    expect(injected.trace).toEqual(['getDb', 'clock', 'prepare', 'get', 'prepare', 'run'])
    expect(injected.result).toEqual({ ok: false, error })
    expect(injected.events).toEqual([])
    const refused = compare({
      setup: (db) => {
        seedExisting(db)
        db.exec(
          "CREATE TRIGGER refuse_update BEFORE UPDATE ON user_script_resources BEGIN SELECT RAISE(ABORT,'update refused'); END",
        )
      },
      run: (s) => failing(s, input({ declarationOrder: 3 })),
    }).production
    expect(refused.trace).toEqual(['getDb', 'clock', 'prepare', 'get', 'prepare', 'run'])
    expect(refused.result).toEqual({
      ok: true,
      value: {
        error: {
          name: 'SqliteError',
          message: 'update refused',
          constructor: 'SqliteError',
          code: 'SQLITE_CONSTRAINT_TRIGGER',
        },
        rows: [SEEDED_ROW],
      },
    })
    expect(refused.events).toEqual([])
  })

  it('propagates a clock failure after the connection and a UUID failure after the lookup', () => {
    const clockError = { sentinel: 'clock' }
    const uuidError = { sentinel: 'uuid' }
    const clock = compare({
      setup: (db) => seedScript(db, 'script'),
      run: (s) => {
        vi.mocked(Date.now).mockImplementation(() => {
          throw clockError
        })
        return upsert(s)(input())
      },
    }).production
    expect(clock.trace).toEqual(['getDb'])
    expect(clock.result).toEqual({ ok: false, error: clockError })
    const uuid = compare({
      setup: (db) => seedScript(db, 'script'),
      run: (s) => {
        vi.mocked(crypto.randomUUID).mockImplementation(() => {
          throw uuidError
        })
        return upsert(s)(input())
      },
    }).production
    expect(uuid.trace).toEqual(['getDb', 'clock', 'prepare', 'get'])
    expect(uuid.result).toEqual({ ok: false, error: uuidError })
    expect(uuid.events).toEqual([])
  })

  it('reads input.kind only after the matching statement has been prepared', () => {
    const kind = (s: Scenario): UserScriptResourceWriteInput => {
      const traced = { ...input() }
      Object.defineProperty(traced, 'kind', {
        enumerable: true,
        get() {
          s.trace.push('kind')
          return 'resource'
        },
      })
      return traced
    }
    const inserted = compare({
      setup: (db) => seedScript(db, 'script'),
      run: (s) => upsert(s)(kind(s)),
    }).production
    expect(inserted.trace).toEqual([
      ...INSERT_TRACE.slice(0, 3),
      'kind',
      'get',
      'uuid',
      'prepare',
      'kind',
      'run',
      'event',
    ])
    const updated = compare({
      setup: seedExisting,
      run: (s) => upsert(s)(kind(s)),
    }).production
    expect(updated.trace).toEqual([
      ...UPDATE_TRACE.slice(0, 3),
      'kind',
      'get',
      'prepare',
      'run',
      'event',
    ])
  })
})

describe('upsertUserScriptResource under native constraints', () => {
  it('keeps an IGNOREd update as a zero-row write that still notifies and returns the stored ID', () => {
    const { production } = compare({
      setup: (db) => {
        seedExisting(db)
        db.exec(
          'CREATE TRIGGER skip_update BEFORE UPDATE ON user_script_resources BEGIN SELECT RAISE(IGNORE); END',
        )
      },
      run: (s) => ({ id: upsert(s)(input()), row: rows(s)[0] }),
    })
    expect(production.result).toEqual({
      ok: true,
      value: {
        id: 'existing',
        row: expect.objectContaining({ updated_at: 6, declaration_order: 1 }),
      },
    })
    expect(production.events).toEqual([{ tables: ['scripts'] }])
  })

  it.each([
    {
      label: 'declaration-order UNIQUE conflict',
      scriptId: 'script',
      message:
        'UNIQUE constraint failed: user_script_resources.script_id, user_script_resources.resource_kind, user_script_resources.declaration_order',
      leftover: expect.objectContaining({ id: 'clash' }),
    },
    {
      label: 'foreign-key violation',
      scriptId: 'missing',
      message: 'FOREIGN KEY constraint failed',
      leftover: expect.objectContaining({ id: 'clash' }),
    },
  ])('surfaces the $label from the native insert without a notification', (options) => {
    const { production } = compare({
      setup: (db) => {
        seedScript(db, 'script')
        seedResource(db, { id: 'clash', scriptId: 'script', key: 'other' })
      },
      run: (s) => failing(s, input({ scriptId: options.scriptId })),
    })
    expect(production.result).toEqual({
      ok: true,
      value: {
        error: expect.objectContaining({ name: 'SqliteError', message: options.message }),
        // The seeded clash row belongs to another identity and survives both failures.
        rows: [options.leftover],
      },
    })
    expect(production.events).toEqual([])
  })

  it('aborts the insert through a trigger and leaves no row or notification', () => {
    const { production } = compare({
      setup: (db) => {
        seedScript(db, 'script')
        db.exec(
          "CREATE TRIGGER refuse_insert BEFORE INSERT ON user_script_resources BEGIN SELECT RAISE(ABORT,'insert refused'); END",
        )
      },
      run: (s) => failing(s, input()),
    })
    expect(production.result).toEqual({
      ok: true,
      value: {
        error: {
          name: 'SqliteError',
          message: 'insert refused',
          constructor: 'SqliteError',
          code: 'SQLITE_CONSTRAINT_TRIGGER',
        },
        rows: [],
      },
    })
    expect(production.events).toEqual([])
  })

  it('buffers its notification until the outer transaction commits and loses it on rollback', () => {
    const committed = compare({
      setup: (db) => seedScript(db, 'script'),
      run: (s) => {
        const seen: unknown[] = []
        const off = dataEvents.subscribeDataChanges((event) =>
          seen.push({ event, inTransaction: s.db.inTransaction, rows: rows(s).length }),
        )
        try {
          return runUserScriptTransaction(() => ({
            id: upsert(s)(input()),
            inside: { inTransaction: s.db.inTransaction, seen: seen.length, rows: rows(s).length },
          }))
        } finally {
          off()
        }
      },
    }).production
    expect(committed.result).toEqual({
      ok: true,
      value: { id: UUID, inside: { inTransaction: true, seen: 0, rows: 1 } },
    })
    expect(committed.events).toEqual([{ tables: ['scripts'] }])
    const rolledBack = compare({
      setup: (db) => seedScript(db, 'script'),
      run: (s) => {
        let escaped: unknown
        try {
          runUserScriptTransaction(() => {
            upsert(s)(input())
            throw new Error('outer rollback')
          })
        } catch (error) {
          escaped = errorInfo(error)
        }
        return { escaped, rows: rows(s) }
      },
    }).production
    expect(rolledBack.result).toEqual({
      ok: true,
      value: {
        escaped: { name: 'Error', message: 'outer rollback', constructor: 'Error' },
        rows: [],
      },
    })
    expect(rolledBack.events).toEqual([])
  })
})
