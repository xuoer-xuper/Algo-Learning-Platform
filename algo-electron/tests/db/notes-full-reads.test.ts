import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import * as filePath from '../../electron/db/repositories/notes/file-path'
import {
  findNoteRow,
  listAllNoteRows,
  listNoteRowsByProblem,
} from '../../electron/db/repositories/notes/reads'
import * as service from '../../electron/notes/NoteService'
import * as storage from '../../electron/notes/noteStorage'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'
import type { DataChangedPayload } from '../../src/shared/types/data'
import { oldFindNoteFilePath } from './notes-file-path-oracle'
import {
  createNotesFullReadsOracle,
  oldFindNoteRow,
  oldListAllNoteRows,
  oldListNoteRowsByProblem,
} from './notes-full-reads-oracle'

vi.mock('../../electron/notes/noteStorage', () => ({
  createNoteFile: vi.fn(),
  deleteNoteFiles: vi.fn(),
  ensureNotesRoot: vi.fn(),
  readNoteFile: vi.fn(),
  resolveNoteAssetPathFromFile: vi.fn(),
  saveNoteImageAsset: vi.fn(),
  writeNoteContent: vi.fn(),
}))

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
const columnKeys = [
  'id',
  'problem_id',
  'title',
  'file_path',
  'note_type',
  'created_at',
  'updated_at',
  'content',
  'word_count',
  'deleted_at',
]
const outputKeys = [
  'id',
  'problem_id',
  'title',
  'file_path',
  'note_type',
  'content',
  'word_count',
  'created_at',
  'updated_at',
]
const projection =
  'select "id", "problem_id", "title", "file_path", "note_type", "created_at", "updated_at", "content", "word_count", "deleted_at" from "notes"'
const generatedSql = {
  problem: `${projection} where "notes"."problem_id" = ? order by "notes"."updated_at" desc`,
  all: `${projection} order by "notes"."updated_at" desc`,
  detail: `${projection} where "notes"."id" = ?`,
  path: 'select "file_path" from "notes" where "notes"."id" = ?',
}
const queries = {
  problem: [oldListNoteRowsByProblem, listNoteRowsByProblem],
  all: [oldListAllNoteRows, listAllNoteRows],
  detail: [oldFindNoteRow, findNoteRow],
  path: [oldFindNoteFilePath, filePath.findNoteFilePath],
} as const
type Query = keyof typeof queries
type ServiceQuery = Exclude<Query, 'path'>
type ReadMethods = Pick<typeof service, 'getNotesByProblem' | 'getAllNotes' | 'getNoteWithContent'>
type Fault = { stage: 'prepare' | 'step'; error: unknown }
let db: Database.Database
let currentDb: Database.Database
let off: () => void
let trace: string[]
let events: DataChangedPayload[]
const directories: string[] = []

beforeEach(() => {
  db = new Database(':memory:')
  db.exec(baseline)
  currentDb = db
  trace = []
  events = []
  for (const fn of Object.values(storage)) vi.mocked(fn).mockReset()
  vi.mocked(storage.readNoteFile).mockImplementation((file) => {
    trace.push(`read:${file}`)
    return '# Original title\n\nfile body'
  })
  vi.spyOn(connection, 'getDb').mockImplementation(() => {
    trace.push('db')
    return currentDb
  })
  vi.spyOn(Date, 'now').mockImplementation(() => {
    throw new Error('read must not acquire a clock')
  })
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
    throw new Error('read must not generate an ID')
  })
  off = subscribeDataChanges((payload) => events.push(payload))
})

afterEach(() => {
  off()
  vi.restoreAllMocks()
  if (db.open) db.close()
  if (currentDb !== db && currentDb.open) currentDb.close()
  for (const directory of directories.splice(0)) {
    const target = path.resolve(directory)
    assert.equal(path.dirname(target), path.resolve(os.tmpdir()))
    assert.ok(path.basename(target).startsWith('algo-notes-full-'))
    assert.equal(fs.lstatSync(target).isSymbolicLink(), false)
    assert.equal(path.dirname(fs.realpathSync(target)), fs.realpathSync(os.tmpdir()))
    fs.rmSync(target, { recursive: true, force: true })
  }
})

function seed(handle = db, row: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    id: 'note',
    problem_id: 'parent',
    title: 'Original title',
    file_path: 'synthetic/note.md',
    note_type: 'unknown-type',
    created_at: 0,
    updated_at: 2,
    content: 'cached body',
    word_count: 19,
    deleted_at: null,
    ...row,
  }
  handle
    .prepare(
      `INSERT INTO notes (id,problem_id,title,file_path,note_type,created_at,updated_at,content,word_count,deleted_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(...columnKeys.map((key) => values[key]))
}

function snapshot(handle = db) {
  const tables = handle
    .prepare<[], { name: string }>(
      "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name",
    )
    .all()
  return {
    schema: handle.prepare('SELECT * FROM sqlite_schema ORDER BY type,name').all(),
    tables: tables.map(({ name }) => ({
      name,
      rows: handle.prepare(`SELECT * FROM "${name.replaceAll('"', '""')}" ORDER BY rowid`).all(),
    })),
    changes: handle.prepare('SELECT total_changes() AS count').get(),
    inTransaction: handle.inTransaction,
  }
}

function outcome(run: () => unknown): { value?: unknown; error?: unknown } {
  try {
    return { value: run() }
  } catch (error) {
    return { error }
  }
}

function comparable(result: ReturnType<typeof outcome>, damaged = false) {
  const { error } = result
  if (!(error instanceof Error)) return result
  return {
    error: {
      name: error.name,
      ...('code' in error ? { code: error.code } : {}),
      ...(damaged ? {} : { message: error.message }),
    },
  }
}

function track(handle: Database.Database, fault?: Fault, afterAll?: () => void) {
  const nativePrepare = handle.prepare.bind(handle)
  const statements: { query: string; method?: string; bindings?: unknown[] }[] = []
  const restores: (() => void)[] = []
  const prepare = vi.spyOn(handle, 'prepare').mockImplementation((query) => {
    trace.push('prepare')
    const entry: (typeof statements)[number] = { query }
    statements.push(entry)
    if (fault?.stage === 'prepare') throw fault.error
    const statement = nativePrepare(query)
    for (const method of ['all', 'get', 'run'] as const) {
      const execute = statement[method].bind(statement)
      const step = vi.spyOn(statement, method).mockImplementation((...bindings: unknown[]) => {
        trace.push(method)
        entry.method = method
        entry.bindings = bindings
        if (fault?.stage === 'step') throw fault.error
        const result = execute(...bindings)
        if (method === 'all') afterAll?.()
        return result
      })
      restores.push(() => step.mockRestore())
    }
    return statement
  })
  return {
    statements,
    restore() {
      prepare.mockRestore()
      for (const restore of restores) restore()
    },
  }
}

function assertNoWrites() {
  expect(events).toEqual([])
  expect(Date.now).not.toHaveBeenCalled()
  expect(crypto.randomUUID).not.toHaveBeenCalled()
  for (const [name, fn] of Object.entries(storage)) {
    if (name !== 'readNoteFile') expect(fn).not.toHaveBeenCalled()
  }
}

function helperParity(query: Query, input: unknown, handle = db, fault?: Fault, damaged = false) {
  const results: ReturnType<typeof outcome>[] = []
  const observations: { trace: string[]; bindings: unknown[] | undefined }[] = []
  for (const [index, operation] of queries[query].entries()) {
    trace.length = 0
    const tracking = track(handle, fault)
    try {
      const result = outcome(() => Reflect.apply(operation, undefined, [handle, input]))
      results.push(result)
      expect(tracking.statements).toHaveLength(1)
      const statement = tracking.statements[0]
      assert.ok(statement)
      if (index === 1) expect(statement.query).toBe(generatedSql[query])
      if (statement.bindings) {
        expect(statement.method).toBe(query === 'all' || query === 'problem' ? 'all' : 'get')
        expect(statement.bindings).toHaveLength(query === 'all' ? 0 : 1)
        if (query !== 'all') expect(statement.bindings[0]).toBe(input)
      }
      if (fault) expect(result.error).toBe(fault.error)
      observations.push({ trace: [...trace], bindings: statement.bindings })
    } finally {
      tracking.restore()
    }
  }
  const [old, current] = results
  assert.ok(old && current)
  expect(comparable(current, damaged)).toEqual(comparable(old, damaged))
  expect(observations[1]).toEqual(observations[0])
  expect(storage.readNoteFile).not.toHaveBeenCalled()
  assertNoWrites()
  return current
}

function oldMethods(): ReadMethods {
  return createNotesFullReadsOracle({ getDb: connection.getDb, readNoteFile: storage.readNoteFile })
}

function invoke(methods: ReadMethods, query: ServiceQuery, input: unknown = 'note') {
  const operation =
    query === 'all'
      ? methods.getAllNotes
      : query === 'problem'
        ? methods.getNotesByProblem
        : methods.getNoteWithContent
  return Reflect.apply(operation, undefined, [input])
}

function serviceParity(query: ServiceQuery, input: unknown = 'note', fault?: Fault) {
  const results = []
  const before = snapshot(currentDb)
  for (const methods of [oldMethods(), service]) {
    trace.length = 0
    vi.mocked(storage.readNoteFile).mockClear()
    const tracking = track(currentDb, fault)
    try {
      const result = outcome(() => invoke(methods, query, input))
      results.push({
        result: comparable(result),
        trace: [...trace],
        reads: [...vi.mocked(storage.readNoteFile).mock.calls],
      })
      expect(tracking.statements).toHaveLength(1)
      if (fault) expect(result.error).toBe(fault.error)
    } finally {
      tracking.restore()
    }
    expect(snapshot(currentDb)).toEqual(before)
    assertNoWrites()
  }
  expect(results[1]).toEqual(results[0])
  return results[1]
}

describe('notes complete query results and raw boundaries', () => {
  it('keeps ten query fields, nine service keys, every nullable/tombstoned/orphan row and tie order', () => {
    seed(db, { id: null, updated_at: 11, note_type: '__proto__', content: '' })
    seed(db, { id: null, updated_at: 11, note_type: '__proto__', content: '' })
    seed(db, { id: '', updated_at: 11, note_type: 'constructor', deleted_at: 0 })
    seed(db, { id: 'note', updated_at: -3, note_type: 'toString', deleted_at: 7 })
    seed(db, { id: 'orphan', problem_id: 'no-such-parent', updated_at: 99 })
    seed(db, { id: 'standalone', problem_id: null, updated_at: 0 })
    const before = snapshot()
    helperParity('problem', 'parent')
    helperParity('all', undefined)
    helperParity('detail', '')
    for (const row of listAllNoteRows(db)) expect(Object.keys(row)).toEqual(columnKeys)
    serviceParity('problem', 'parent')
    serviceParity('all')
    expect(service.getNotesByProblem('parent')).toHaveLength(4)
    expect(service.getNotesByProblemForDelete('parent')).toEqual(
      service.getNotesByProblem('parent'),
    )
    expect(service.getAllNotes()).toHaveLength(6)
    for (const note of service.getAllNotes()) {
      expect(Object.keys(note)).toEqual(outputKeys)
      expect(note).not.toHaveProperty('deleted_at')
    }
    expect(storage.readNoteFile).not.toHaveBeenCalled()
    expect(snapshot()).toEqual(before)
  })

  it.each(['problem', 'all', 'detail', 'path'] as const)('preserves empty %s results', (query) => {
    const result = helperParity(query, 'missing')
    expect(result.value).toEqual(query === 'problem' || query === 'all' ? [] : undefined)
  })

  it.each([
    '',
    'Case',
    ' spaced ',
    '\t\n',
    "O'Reilly",
    '%_\\',
    "' OR 1=1 --",
    '\u4e2d\u6587',
    'emoji-\ud83d\ude00',
    'with\0nul',
    '\ud800',
  ])('retains stored native identity and literal matching for %j', (id) => {
    seed(db, { id, problem_id: id, file_path: '', deleted_at: 0 })
    helperParity('detail', id)
    helperParity('path', id)
    helperParity('problem', id)
    serviceParity('detail', id)
  })

  it.each([
    ['zero', 0],
    ['negative', -3],
    ['fraction', 1.75],
    ['safe-edge', Number.MAX_SAFE_INTEGER],
    ['out-of-Date', 8.64e15 + 1],
    ['raw-text', 'not-a-time'],
    ['blob', Buffer.from([0, 255])],
    ['bigint', 9007199254740993n],
    ['infinity', Infinity],
  ])('passes all three diagnostic instant scalars through unchanged: %s', (_label, value) => {
    seed(db, { created_at: value, updated_at: value, deleted_at: value, word_count: value })
    const before = snapshot()
    for (const query of ['problem', 'all', 'detail'] as const)
      helperParity(query, query === 'problem' ? 'parent' : 'note')
    for (const query of ['problem', 'all', 'detail'] as const)
      serviceParity(query, query === 'problem' ? 'parent' : 'note')
    expect(snapshot()).toEqual(before)
  })

  it.each([false, true])(
    'respects explicit safeIntegers=%s for selected and discarded fields',
    (safe) => {
      seed(db, { created_at: 9007199254740993n, updated_at: 0, deleted_at: 2, word_count: 7 })
      db.defaultSafeIntegers(safe)
      for (const query of ['problem', 'all', 'detail'] as const)
        helperParity(query, query === 'problem' ? 'parent' : 'note')
      const row = findNoteRow(db, 'note')
      assert.ok(row)
      expect(typeof row.created_at).toBe(safe ? 'bigint' : 'number')
      expect(row.deleted_at).toBe(safe ? 2n : 2)
      serviceParity('detail')
    },
  )

  it('derives malformed native parameter behavior from old SQL rather than another driver', () => {
    seed()
    seed(db, { id: null })
    const values: unknown[] = [
      null,
      undefined,
      123,
      0.5,
      -1,
      NaN,
      Infinity,
      123n,
      2n ** 63n,
      true,
      false,
      Symbol('id'),
      {},
      { noteId: 'note', problemId: 'parent' },
      new Date(0),
      () => 'note',
      Buffer.from('note'),
      new Uint8Array([110, 111, 116, 101]),
      new ArrayBuffer(0),
      [],
      ['note'],
      ['note', 'parent'],
      [null],
      [undefined],
      [['note']],
      [{}],
    ]
    const before = snapshot()
    for (const value of values) {
      for (const query of ['problem', 'detail', 'path'] as const) helperParity(query, value)
    }
    expect(snapshot()).toEqual(before)
  })

  it.each(['problem', 'all', 'detail', 'path'] as const)(
    'keeps %s failure stage and thrown-object identity',
    (query) => {
      seed()
      for (const stage of ['prepare', 'step'] as const) {
        const error = { sentinel: `${query}/${stage}` }
        helperParity(query, 'note', db, { stage, error })
      }
    },
  )
})

describe('notes service fallback and query ownership', () => {
  it('returns null for absence and never reads a file for lists or nonempty cache', () => {
    serviceParity('detail', 'missing')
    expect(service.getNoteWithContent('missing')).toBeNull()
    seed()
    serviceParity('problem', 'parent')
    serviceParity('all')
    serviceParity('detail')
    expect(storage.readNoteFile).not.toHaveBeenCalled()
    expect(service.getNoteWithContent('note')?.content).toBe('cached body')
  })

  it.each(['# Old title\n\nfile body', '', null])(
    'keeps the entire falsy-cache fallback %j without cache/count repair',
    (fileContent) => {
      seed(db, { title: 'Renamed title', content: '', word_count: 991, file_path: '' })
      vi.mocked(storage.readNoteFile).mockImplementation((file) => {
        trace.push(`read:${file}`)
        return fileContent
      })
      const result = serviceParity('detail')
      expect(result?.trace).toEqual(['db', 'prepare', 'get', 'read:'])
      expect(service.getNoteWithContent('note')).toMatchObject({
        content: fileContent ?? '',
        word_count: 991,
        title: 'Renamed title',
      })
      expect(db.prepare('SELECT content,word_count FROM notes').get()).toEqual({
        content: '',
        word_count: 991,
      })
    },
  )

  it('propagates a throwing storage seam after SQL with no catch or mutation', () => {
    seed(db, { content: '' })
    const sentinel = { error: 'file read seam' }
    vi.mocked(storage.readNoteFile).mockImplementation((file) => {
      trace.push(`read:${file}`)
      throw sentinel
    })
    serviceParity('detail')
    expect(outcome(() => service.getNoteWithContent('note')).error).toBe(sentinel)
  })

  it.each(['problem', 'all', 'detail'] as const)(
    'keeps %s acquisition/prepare/step failures before files',
    (query) => {
      seed(db, { content: '' })
      for (const stage of ['prepare', 'step'] as const) {
        serviceParity(query, query === 'problem' ? 'parent' : 'note', { stage, error: { stage } })
        expect(storage.readNoteFile).not.toHaveBeenCalled()
      }
      const sentinel = { stage: 'db' }
      vi.mocked(connection.getDb).mockImplementation(() => {
        throw sentinel
      })
      expect(outcome(() => invoke(oldMethods(), query)).error).toBe(sentinel)
      expect(outcome(() => invoke(service, query)).error).toBe(sentinel)
      expect(storage.readNoteFile).not.toHaveBeenCalled()
    },
  )

  it('keeps query_only and actual readonly reads without writes', () => {
    seed()
    const before = snapshot()
    db.pragma('query_only=ON')
    for (const query of ['problem', 'all', 'detail', 'path'] as const)
      helperParity(query, query === 'problem' ? 'parent' : 'note')
    serviceParity('detail')
    expect(snapshot()).toEqual(before)
    db.pragma('query_only=OFF')
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'algo-notes-full-'))
    directories.push(directory)
    const file = path.join(directory, 'readonly.sqlite')
    db.prepare('VACUUM INTO ?').run(file)
    const readonly = new Database(file, { readonly: true })
    try {
      for (const query of ['problem', 'all', 'detail', 'path'] as const)
        helperParity(query, query === 'problem' ? 'parent' : 'note', readonly)
    } finally {
      readonly.close()
    }
  })

  it('uses explicit handles and the current lifecycle handle after close/reinitialization', () => {
    seed()
    const other = new Database(':memory:')
    other.exec(baseline)
    seed(other, { title: 'independent handle' })
    try {
      helperParity('detail', 'note', other)
      expect(findNoteRow(other, 'note')?.title).toBe('independent handle')
      db.close()
      helperParity('detail', 'note', db)
      expect(outcome(() => service.getNoteWithContent('note')).error).toBeInstanceOf(Error)
      currentDb = new Database(':memory:')
      currentDb.exec(baseline)
      seed(currentDb, { title: 'new lifecycle handle' })
      serviceParity('detail')
      expect(service.getNoteWithContent('note')?.title).toBe('new lifecycle handle')
      expect(findNoteRow(other, 'note')?.title).toBe('independent handle')
    } finally {
      other.close()
    }
  })

  it('sees caller transaction/savepoint state and leaves rollback/lifecycle untouched', () => {
    seed()
    db.exec('BEGIN')
    seed(db, { id: 'outer', content: '' })
    serviceParity('problem', 'parent')
    db.exec('SAVEPOINT nested')
    seed(db, { id: 'inner' })
    serviceParity('all')
    serviceParity('detail', 'inner')
    expect(db.inTransaction).toBe(true)
    db.exec('ROLLBACK TO nested; RELEASE nested')
    expect(service.getNoteWithContent('inner')).toBeNull()
    db.exec('ROLLBACK')
    expect(service.getNotesByProblem('parent')).toHaveLength(1)
    expect(db.inTransaction).toBe(false)
    assertNoWrites()
  })
})

describe('notes qualified schema and private nullable deletion boundary', () => {
  it.each(['table', 'id', 'problem_id', 'updated_at'] as const)(
    'preserves common preparation failures for missing %s',
    (column) => {
      seed()
      if (column === 'table') db.exec('DROP TABLE notes')
      else db.exec(`ALTER TABLE notes RENAME COLUMN ${column} TO missing_column`)
      const query = column === 'problem_id' || column === 'updated_at' ? 'problem' : 'detail'
      const result = helperParity(query, 'note', db, undefined, true)
      expect(result.error).toMatchObject({ name: 'SqliteError', code: 'SQLITE_ERROR' })
      expect(trace).toEqual(['prepare'])
    },
  )

  it.each(['word_count', 'deleted_at', 'content', 'created_at'])(
    'discloses non-equivalence for removed projection-only %s',
    (column) => {
      seed()
      db.exec(`ALTER TABLE notes DROP COLUMN ${column}`)
      expect(outcome(() => oldFindNoteRow(db, 'note')).error).toBeUndefined()
      const tracking = track(db)
      try {
        const result = outcome(() => findNoteRow(db, 'note'))
        expect(result.error).toMatchObject({ name: 'SqliteError', code: 'SQLITE_ERROR' })
        expect(trace).toEqual(['prepare'])
      } finally {
        tracking.restore()
      }
    },
  )

  it('still looks up NULL before refusing files and deletes empty string IDs internally', () => {
    seed(db, { id: null, updated_at: 3 })
    seed(db, { id: '', updated_at: 2 })
    const lookup = vi.spyOn(filePath, 'findNoteFilePath')
    expect(service.getNotesByProblemForDelete('parent')).toHaveLength(2)
    expect(service.deleteNotesByProblem('parent')).toBe(1)
    expect(lookup.mock.calls.map((args) => args[1])).toEqual([null, ''])
    expect(storage.deleteNoteFiles).toHaveBeenCalledExactlyOnceWith('synthetic/note.md', '')
    expect(events).toEqual([{ tables: ['notes'] }])
    expect(db.prepare('SELECT id FROM notes').all()).toEqual([{ id: null }])
  })

  it('executes the NULL lookup preparation even if the table disappears immediately after list all', () => {
    seed(db, { id: null })
    const nativeExec = db.exec.bind(db)
    const tracking = track(db, undefined, () => nativeExec('DROP TABLE notes'))
    try {
      expect(outcome(() => service.deleteNotesByProblem('parent')).error).toMatchObject({
        code: 'SQLITE_ERROR',
      })
      expect(trace).toEqual(['db', 'prepare', 'all', 'db', 'prepare'])
    } finally {
      tracking.restore()
    }
    expect(storage.deleteNoteFiles).not.toHaveBeenCalled()
    expect(events).toEqual([])
  })

  it('throws the approved integrity error only after an impossible found-NULL lookup seam', () => {
    seed(db, { id: null })
    vi.spyOn(filePath, 'findNoteFilePath').mockImplementation((_handle, id) => {
      trace.push(`lookup:${String(id)}`)
      return { file_path: 'synthetic/note.md' }
    })
    expect(() => service.deleteNotesByProblem('parent')).toThrow(
      'Cannot delete a note without an identifier',
    )
    expect(trace).toEqual(['db', 'db', 'lookup:null'])
    expect(storage.deleteNoteFiles).not.toHaveBeenCalled()
    expect(events).toEqual([])
    expect(db.prepare('SELECT id FROM notes').all()).toEqual([{ id: null }])
  })
})
