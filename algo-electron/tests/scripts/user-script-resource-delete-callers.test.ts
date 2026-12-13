import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type Database from 'better-sqlite3'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { getAllScripts } from '../../electron/db/repositories/userScriptRepository'
import {
  replaceUserScriptResources,
  type UserScriptResourceWriteInput,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import { persistUserScriptInstall } from '../../electron/scripts/UserScriptInstaller'
import {
  decideUserScriptImport,
  type UserScriptImportDecision,
} from '../../electron/scripts/userScriptImport'
import type { PreparedUserScriptResource } from '../../electron/scripts/UserScriptResourceCache'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'

const TABLES = [
  'user_scripts',
  'user_script_resources',
  'user_script_update_state',
  'user_script_values',
  'user_script_host_permissions',
] as const
const NOW = 1768443630123
const SOURCE_URL = 'https://example.test/helper.user.js'
type Resource = Omit<UserScriptResourceWriteInput, 'scriptId'>
type Topic = { tables: string[]; inTransaction: boolean; keys: string[] }

let directory: string, scriptsDirectory: string, observeKeys: Database.Statement
const handles: Database.Database[] = []
const subscriptions: Array<() => void> = []

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'script-resource-delete-callers-'))
  scriptsDirectory = path.join(directory, 'userscripts')
  fs.mkdirSync(scriptsDirectory)
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  handles.push(initDbAtPath(path.join(directory, 'db.sqlite')))
  // Prepared before any statement recording, so a listener's observation adds no recorded statement.
  observeKeys = getDb()
    .prepare('SELECT resource_key FROM user_script_resources ORDER BY rowid')
    .pluck()
})
afterEach(() => {
  for (const off of subscriptions.splice(0)) off()
  closeDb()
  vi.restoreAllMocks()
  assert.ok(handles.every((handle) => !handle.open))
  assert.equal(path.dirname(path.resolve(directory)), path.resolve(os.tmpdir()))
  assert.ok(path.basename(directory).startsWith('script-resource-delete-callers-'))
  fs.rmSync(directory, { recursive: true, force: true })
})
afterAll(() => {
  console.log(
    JSON.stringify({
      handles: handles.length,
      closed: handles.filter((handle) => !handle.open).length,
    }),
  )
})

function input(key: string, order = 0): Resource {
  return {
    kind: 'resource',
    key,
    declarationOrder: order,
    sourceUrl: `https://example.test/${key}`,
  }
}
function resource(key = 'old', order = 0): PreparedUserScriptResource {
  return {
    ...input(key, order),
    content: new Uint8Array([0, order, 255]),
    contentEncoding: 'binary',
    contentType: 'application/octet-stream',
    integrity: null,
    fetchedAt: 17 + order,
  }
}
function seedScript(id: string): void {
  getDb()
    .prepare(
      `INSERT INTO user_scripts
      (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at)
      VALUES (?,?,'resource-delete-callers',?,'[]','',0,1)`,
    )
    .run(id, id, id)
}
function code(version = '1.0'): string {
  return [
    '// ==UserScript==',
    '// @name Helper',
    '// @namespace urn:resource-delete:test',
    `// @version ${version}`,
    '// @match https://example.test/*',
    '// ==/UserScript==',
    'void 0;',
  ].join('\n')
}
function incoming(source: string): UserScriptImportDecision {
  return decideUserScriptImport({
    code: source,
    sourceFileName: 'source.user.js',
    existingScripts: getAllScripts().map((script) => ({
      id: script.id,
      namespace: script.namespace,
      identityName: script.identity_name,
      version: script.version,
      filePath: script.file_path,
    })),
  })
}
function destination(decision: UserScriptImportDecision): string {
  return path.join(scriptsDirectory, decision.fileName)
}
function sourceFile(source: string): string {
  const file = path.join(directory, 'source.user.js')
  fs.writeFileSync(file, source, { flag: 'wx' })
  return file
}
async function seed() {
  const previous = incoming(code())
  const id = await persistUserScriptInstall({
    decision: previous,
    resources: [resource('old')],
    scriptsDirectory,
    sourceUrl: SOURCE_URL,
    now: new Date(7),
  })
  return { id, previous, oldPath: destination(previous) }
}
function rows() {
  return TABLES.map((table) => getDb().prepare(`SELECT * FROM ${table} ORDER BY rowid`).all())
}
function keys(): string[] {
  return getDb()
    .prepare('SELECT resource_key FROM user_script_resources ORDER BY rowid')
    .pluck()
    .all() as string[]
}
function stored() {
  return getDb()
    .prepare(
      'SELECT script_id,resource_key,declaration_order FROM user_script_resources ORDER BY rowid',
    )
    .all()
}
function topics(): Topic[] {
  const events: Topic[] = []
  subscriptions.push(
    subscribeDataChanges((event) => {
      // Subscribers are guarded: collect here, assert outside the listener.
      events.push({
        ...event,
        inTransaction: getDb().inTransaction,
        keys: observeKeys.all() as string[],
      })
    }),
  )
  return events
}
// Records "verb table" for every eagerly prepared statement and the bindings of each DELETE run.
function head(sql: string): string {
  const tokens = sql
    .replaceAll('"', '')
    .trim()
    .split(/\s+/)
    .map((token) => token.toLowerCase())
  if (tokens[0] === 'insert' || tokens[0] === 'delete') return `${tokens[0]} ${tokens[2]}`
  if (tokens[0] === 'update') return `update ${tokens[1]}`
  return `select ${tokens[tokens.indexOf('from') + 1]}`
}
function statements() {
  const db = getDb()
  const heads: string[] = []
  const deletes: unknown[][] = []
  const original = db.prepare
  db.prepare = new Proxy(original, {
    apply(target, receiver, args: unknown[]) {
      const sql = String(args[0])
      heads.push(head(sql))
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      if (head(sql) === 'delete user_script_resources') {
        statement.run = new Proxy(statement.run, {
          apply(run, runReceiver, values: unknown[]) {
            deletes.push(values)
            return Reflect.apply(run, runReceiver, values)
          },
        })
      }
      return statement
    },
  })
  return {
    heads,
    deletes,
    restore() {
      db.prepare = original
    },
  }
}
function watchTransactions() {
  const db = getDb(),
    original = db.transaction,
    completed: unknown[] = []
  let started = 0
  db.transaction = new Proxy(original, {
    apply(target, receiver, args: unknown[]) {
      const callback = args[0]
      assert.ok(typeof callback === 'function')
      const wrapped = new Proxy(callback, {
        apply(operation, callbackReceiver, parameters: unknown[]) {
          started++
          const value: unknown = Reflect.apply(operation, callbackReceiver, parameters)
          completed.push(value)
          return value
        },
      })
      return Reflect.apply(target, receiver, [wrapped, ...args.slice(1)])
    },
  })
  return {
    completed,
    get started() {
      return started
    },
    restore() {
      db.transaction = original
    },
  }
}
function noTemporaryFiles() {
  assert.ok(fs.readdirSync(scriptsDirectory).every((name) => !name.endsWith('.tmp')))
}

describe('replaceUserScriptResources', () => {
  it('deletes once, then upserts each item in order with its own notification', () => {
    seedScript('script')
    replaceUserScriptResources('script', [input('old-a', 0), input('old-b', 1)])
    const sql = statements(),
      events = topics()
    try {
      replaceUserScriptResources('script', [input('second', 1), input('first', 0)])
    } finally {
      sql.restore()
    }
    expect(sql.deletes).toEqual([['script']])
    expect(sql.heads).toEqual([
      'delete user_script_resources',
      'select user_script_resources',
      'insert user_script_resources',
      'select user_script_resources',
      'insert user_script_resources',
    ])
    expect(stored()).toEqual([
      { script_id: 'script', resource_key: 'second', declaration_order: 1 },
      { script_id: 'script', resource_key: 'first', declaration_order: 0 },
    ])
    // The direct synchronous listener observes the emptied table before the first insertion.
    expect(events).toEqual([
      { tables: ['scripts'], inTransaction: false, keys: [] },
      { tables: ['scripts'], inTransaction: false, keys: ['second'] },
      { tables: ['scripts'], inTransaction: false, keys: ['second', 'first'] },
    ])
  })

  it.each([false, true])('empty replacement executes the deletion with prior rows=%s', (prior) => {
    seedScript('script')
    if (prior) replaceUserScriptResources('script', [input('old')])
    const sql = statements(),
      events = topics()
    try {
      replaceUserScriptResources('script', [])
    } finally {
      sql.restore()
    }
    expect(sql.deletes).toEqual([['script']])
    expect(sql.heads).toEqual(['delete user_script_resources'])
    expect(stored()).toEqual([])
    expect(events).toEqual(prior ? [{ tables: ['scripts'], inTransaction: false, keys: [] }] : [])
  })

  it.each(['', '   ', '\n\t'])(
    'invalid script ID %j is rejected before any statement',
    (scriptId) => {
      seedScript('script')
      replaceUserScriptResources('script', [input('old')])
      const sql = statements(),
        events = topics()
      try {
        expect(() => replaceUserScriptResources(scriptId, [input('new')])).toThrow(
          'Userscript runtime scriptId must be a non-empty string',
        )
      } finally {
        sql.restore()
      }
      expect(sql.heads).toEqual([])
      expect(events).toEqual([])
      expect(keys()).toEqual(['old'])
    },
  )

  it('diagnostic non-string script ID is rejected before any statement', () => {
    seedScript('script')
    replaceUserScriptResources('script', [input('old')])
    const sql = statements()
    try {
      for (const scriptId of [null, undefined, 4])
        expect(() => Reflect.apply(replaceUserScriptResources, undefined, [scriptId, []])).toThrow(
          TypeError,
        )
    } finally {
      sql.restore()
    }
    expect(sql.heads).toEqual([])
    expect(keys()).toEqual(['old'])
  })

  it('passes the original untrimmed script ID to the deletion without normalization', () => {
    seedScript(' script ')
    replaceUserScriptResources(' script ', [input('old')])
    const sql = statements(),
      events = topics()
    try {
      replaceUserScriptResources(' script ', [input('new')])
    } finally {
      sql.restore()
    }
    expect(sql.deletes).toEqual([[' script ']])
    expect(stored()).toEqual([{ script_id: ' script ', resource_key: 'new', declaration_order: 0 }])
    expect(events.map((event) => event.keys)).toEqual([[], ['new']])
  })

  it('later validation failure keeps the committed deletion and earlier insert', () => {
    seedScript('script')
    replaceUserScriptResources('script', [input('old')])
    const sql = statements(),
      events = topics()
    try {
      expect(() => replaceUserScriptResources('script', [input('first'), input('', 1)])).toThrow(
        'Userscript runtime key must be a non-empty string',
      )
    } finally {
      sql.restore()
    }
    expect(sql.heads).toEqual([
      'delete user_script_resources',
      'select user_script_resources',
      'insert user_script_resources',
    ])
    expect(keys()).toEqual(['first'])
    expect(getDb().inTransaction).toBe(false)
    expect(events.map((event) => event.keys)).toEqual([[], ['first']])
  })

  it('diagnostic failing iterator keeps the committed deletion and earlier insert', () => {
    seedScript('script')
    replaceUserScriptResources('script', [input('old')])
    const events = topics()
    function* failing(): Generator<Resource> {
      yield input('first')
      throw new Error('iterator failed')
    }
    expect(() => replaceUserScriptResources('script', failing() as unknown as Resource[])).toThrow(
      'iterator failed',
    )
    expect(keys()).toEqual(['first'])
    expect(getDb().inTransaction).toBe(false)
    expect(events.map((event) => event.keys)).toEqual([[], ['first']])
  })

  it('spread getter failure occurs after the deletion and before that upsert', () => {
    seedScript('script')
    replaceUserScriptResources('script', [input('old')])
    const sql = statements(),
      events = topics()
    const broken = { ...input('first') }
    Object.defineProperty(broken, 'key', {
      enumerable: true,
      get() {
        throw new Error('getter failed')
      },
    })
    try {
      expect(() => replaceUserScriptResources('script', [broken])).toThrow('getter failed')
    } finally {
      sql.restore()
    }
    expect(sql.heads).toEqual(['delete user_script_resources'])
    expect(stored()).toEqual([])
    expect(events.map((event) => event.keys)).toEqual([[]])
  })

  it('insert failure keeps the committed deletion and earlier insert with no refused-row event', () => {
    seedScript('script')
    replaceUserScriptResources('script', [input('old')])
    getDb().exec(
      "CREATE TRIGGER refuse_resource BEFORE INSERT ON user_script_resources WHEN NEW.resource_key='second' BEGIN SELECT RAISE(ABORT,'second refused'); END",
    )
    const events = topics()
    expect(() =>
      replaceUserScriptResources('script', [input('first'), input('second', 1)]),
    ).toThrow('second refused')
    expect(keys()).toEqual(['first'])
    expect(getDb().inTransaction).toBe(false)
    expect(events.map((event) => event.keys)).toEqual([[], ['first']])
  })

  it('diagnostic enumerable scriptId follows the spread order after deleting by the validated ID', () => {
    seedScript('script')
    seedScript('other')
    replaceUserScriptResources('script', [input('old')])
    const sql = statements()
    // Diagnostic only: the public input type omits scriptId; the spread order is what is observed.
    const override = { ...input('first'), scriptId: 'other' }
    try {
      replaceUserScriptResources('script', [override])
    } finally {
      sql.restore()
    }
    expect(sql.deletes).toEqual([['script']])
    expect(stored()).toEqual([{ script_id: 'other', resource_key: 'first', declaration_order: 0 }])
  })
})

describe('persistUserScriptInstall', () => {
  it('update deletes the old resources before inserting replacements and the state inside one transaction', async () => {
    const existing = await seed(),
      next = incoming(code('2.0')),
      selected = sourceFile(next.code),
      order: string[] = [],
      events = topics()
    getDb().function('proof_phase', (phase: string) => {
      order.push(phase)
      return 0
    })
    getDb().exec(
      "CREATE TRIGGER proof_parent AFTER UPDATE OF code ON user_scripts BEGIN SELECT proof_phase('parent'); END; CREATE TRIGGER proof_delete BEFORE DELETE ON user_script_resources BEGIN SELECT proof_phase('delete'); END; CREATE TRIGGER proof_insert AFTER INSERT ON user_script_resources BEGIN SELECT proof_phase('insert'); END; CREATE TRIGGER proof_state BEFORE INSERT ON user_script_update_state BEGIN SELECT proof_phase('state'); END",
    )
    assert.equal(
      await persistUserScriptInstall({
        decision: next,
        resources: [resource('second', 1), resource('first', 0)],
        scriptsDirectory,
        sourceFilePath: selected,
        sourceUrl: SOURCE_URL,
        now: new Date(23),
      }),
      existing.id,
    )
    expect(order).toEqual(['parent', 'delete', 'insert', 'insert', 'state'])
    expect(events).toEqual([
      { tables: ['scripts'], inTransaction: false, keys: ['second', 'first'] },
    ])
    expect(fs.existsSync(existing.oldPath)).toBe(false)
    noTemporaryFiles()
  })

  for (const reused of [false, true])
    it(`resource deletion failure rolls back the parent and ${reused ? 'retains the reused' : 'removes the new'} destination`, async () => {
      const existing = await seed(),
        next = incoming(code('2.0')),
        selected = sourceFile(next.code),
        file = destination(next)
      if (reused) fs.writeFileSync(file, next.code, { flag: 'wx' })
      const previous = rows()
      getDb().exec(
        "CREATE TRIGGER refuse_resource_delete BEFORE DELETE ON user_script_resources BEGIN SELECT RAISE(ABORT,'delete refused'); END",
      )
      const sql = statements(),
        events = topics(),
        tx = watchTransactions()
      try {
        await expect(
          persistUserScriptInstall({
            decision: next,
            resources: [resource('new')],
            scriptsDirectory,
            sourceFilePath: selected,
            sourceUrl: SOURCE_URL,
            now: new Date(23),
          }),
        ).rejects.toMatchObject({ message: 'delete refused', code: 'SQLITE_CONSTRAINT_TRIGGER' })
      } finally {
        tx.restore()
        sql.restore()
      }
      // The refusal was reached through the resource deletion, after the staged parent update.
      const deleted = sql.heads.indexOf('delete user_script_resources')
      expect(deleted).toBeGreaterThan(sql.heads.indexOf('update user_scripts'))
      expect(deleted).toBeGreaterThan(-1)
      expect(sql.deletes).toEqual([[existing.id]])
      expect(sql.heads).not.toContain('insert user_script_resources')
      expect(sql.heads).not.toContain('insert user_script_update_state')
      expect(tx.started).toBe(1)
      expect(tx.completed).toEqual([])
      expect(getDb().inTransaction).toBe(false)
      expect(rows()).toEqual(previous)
      expect(events).toEqual([])
      expect(fs.existsSync(file)).toBe(reused)
      if (reused) expect(fs.readFileSync(file, 'utf8')).toBe(next.code)
      expect(fs.readFileSync(existing.oldPath, 'utf8')).toBe(existing.previous.code)
      expect(fs.readFileSync(selected, 'utf8')).toBe(next.code)
      noTemporaryFiles()
    })
})
