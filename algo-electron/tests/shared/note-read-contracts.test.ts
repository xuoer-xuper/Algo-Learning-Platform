import { describe, expect, expectTypeOf, it } from 'vitest'
import { isNoteId } from '../../src/shared/note-id'
import { isInternalPageId } from '../../src/shared/internal-page-id'
import {
  noteReadRecordSchema,
  noteRecordSchema,
  type NoteReadRecord,
  type NoteRecord,
} from '../../src/shared/types/notes'
import {
  deleteInput,
  getForDeleteInput,
  getInput,
  listByProblemInput,
  updateTypeInput,
} from '../../src/shared/types/ipc/notes'
import type { NoteCreatedItem, NoteItem } from '../../src/features/problems/notesTypes'
import type {
  createProblemNote,
  listNotesByProblem,
  loadNote,
  loadNotesForDelete,
} from '../../src/features/problems/problemsApi'

const note: NoteRecord = {
  id: 'created',
  problem_id: null,
  title: 'Title',
  content: '',
  note_type: 'solution',
  word_count: 0,
  updated_at: 0,
}

describe('notes read and create contracts', () => {
  it('derives the read shape by changing only ID nullability', () => {
    expect(noteReadRecordSchema.parse({ ...note, id: null })).toEqual({ ...note, id: null })
    expect(noteRecordSchema.safeParse({ ...note, id: null }).success).toBe(false)
    expect(Object.keys(noteReadRecordSchema.shape)).toEqual(Object.keys(noteRecordSchema.shape))
    for (const key of [
      'problem_id',
      'title',
      'content',
      'note_type',
      'word_count',
      'updated_at',
    ] as const) {
      expect(noteReadRecordSchema.shape[key]).toBe(noteRecordSchema.shape[key])
    }
    for (const id of ['', 'valid', 'x'.repeat(201)]) {
      expect(noteReadRecordSchema.parse({ ...note, id })).toEqual(
        noteRecordSchema.parse({ ...note, id }),
      )
    }
  })

  it.each([undefined, 0, 1n, false, {}, [], ['id']].map((id) => ({ id })))(
    'does not accept non-text read ID case %#',
    ({ id }) => {
      expect(noteReadRecordSchema.safeParse({ ...note, id }).success).toBe(false)
      expect(noteRecordSchema.safeParse({ ...note, id }).success).toBe(false)
    },
  )

  it.each(['solution', 'review', 'summary', '', 'unknown', '__proto__', 'constructor', 'toString'])(
    'preserves arbitrary stored type %j without widening writable types',
    (noteType) => {
      expect(noteReadRecordSchema.parse({ ...note, id: null, note_type: noteType }).note_type).toBe(
        noteType,
      )
      expect(noteRecordSchema.parse({ ...note, note_type: noteType }).note_type).toBe(noteType)
      expect(updateTypeInput[0].safeParse({ noteId: 'id', noteType }).success).toBe(
        ['solution', 'review', 'summary'].includes(noteType),
      )
    },
  )

  it.each([0, -1, 1768443630123])('retains integer timestamps %s in both schemas', (updated_at) => {
    expect(noteReadRecordSchema.safeParse({ ...note, id: null, updated_at }).success).toBe(true)
    expect(noteRecordSchema.safeParse({ ...note, updated_at }).success).toBe(true)
  })

  it.each([null, undefined, 1.5, NaN, Infinity, '0', 1n, new Date(0)])(
    'does not relax integer-time validation for case %#',
    (updated_at) => {
      expect(noteReadRecordSchema.safeParse({ ...note, id: null, updated_at }).success).toBe(false)
      expect(noteRecordSchema.safeParse({ ...note, updated_at }).success).toBe(false)
    },
  )

  it('keeps read nullable IDs and created string IDs through preload and feature types', () => {
    expectTypeOf<NoteReadRecord['id']>().toEqualTypeOf<string | null>()
    expectTypeOf<NoteRecord['id']>().toEqualTypeOf<string>()
    expectTypeOf<NoteItem['id']>().toEqualTypeOf<string | null>()
    expectTypeOf<NoteCreatedItem['id']>().toEqualTypeOf<string>()
    expectTypeOf<ReturnType<typeof createProblemNote>>().toEqualTypeOf<Promise<NoteCreatedItem>>()
    expectTypeOf<ReturnType<typeof listNotesByProblem>>().toEqualTypeOf<Promise<NoteItem[]>>()
    expectTypeOf<ReturnType<typeof loadNotesForDelete>>().toEqualTypeOf<Promise<NoteItem[]>>()
    expectTypeOf<ReturnType<typeof loadNote>>().toEqualTypeOf<Promise<NoteItem | null>>()
    expectTypeOf<ReturnType<typeof window.api.notes.listByProblem>>().toEqualTypeOf<
      Promise<NoteReadRecord[]>
    >()
    expectTypeOf<ReturnType<typeof window.api.notes.getForDelete>>().toEqualTypeOf<
      Promise<NoteReadRecord[]>
    >()
    expectTypeOf<ReturnType<typeof window.api.notes.get>>().toEqualTypeOf<
      Promise<NoteReadRecord | null>
    >()
    expectTypeOf<ReturnType<typeof window.api.notes.create>>().toEqualTypeOf<Promise<NoteRecord>>()
    expectTypeOf<Parameters<typeof window.api.notes.delete>>().toEqualTypeOf<[noteId: string]>()
  })
})

describe('notes action ID eligibility', () => {
  it('matches the unchanged notes IPC schemas for text and non-text boundaries', () => {
    const values: unknown[] = [
      null,
      undefined,
      false,
      0,
      1n,
      {},
      [],
      ['id'],
      new String('id'),
      Symbol('id'),
      '',
      'a',
      'x'.repeat(200),
      'x'.repeat(201),
      '\u{1f600}'.repeat(100),
      '\u{1f600}'.repeat(101),
      '\ud800',
      '\udfff',
      ' ',
      ' leading',
      'trailing ',
      'middle space',
      '\t\n',
      'a:/?=&#%b',
      ...Array.from({ length: 128 }, (_, index) => `a${String.fromCodePoint(index)}b`),
    ]
    for (const value of values) {
      for (const schema of [
        getInput[0],
        deleteInput[0],
        listByProblemInput[0],
        getForDeleteInput[0],
      ]) {
        expect(isNoteId(value)).toBe(schema.safeParse(value).success)
      }
    }
  })

  it('does not accidentally substitute the stricter internal-page ID policy', () => {
    for (const id of [' ', '\t', '\n', '\u0000', '\u007f', 'a b', ' leading', 'trailing ']) {
      expect(isNoteId(id)).toBe(true)
      expect(isInternalPageId(id)).toBe(false)
    }
    expect(isNoteId('\u{1f600}'.repeat(100))).toBe(true)
    expect(isNoteId('\u{1f600}'.repeat(101))).toBe(true)
    expect(isInternalPageId('\u{1f600}'.repeat(101))).toBe(false)
  })

  it.each([
    { name: 'empty', value: '', accepted: false },
    { name: 'BMP 200', value: 'x'.repeat(200), accepted: true },
    { name: 'BMP 201', value: 'x'.repeat(201), accepted: false },
    { name: 'astral 100', value: '\u{1f600}'.repeat(100), accepted: true },
    { name: 'astral 101', value: '\u{1f600}'.repeat(101), accepted: true },
    { name: 'astral 200', value: '\u{1f600}'.repeat(200), accepted: true },
    { name: 'astral 201', value: '\u{1f600}'.repeat(201), accepted: false },
    { name: 'BMP 199 plus astral', value: 'x'.repeat(199) + '\u{1f600}', accepted: true },
    { name: 'BMP 200 plus astral', value: 'x'.repeat(200) + '\u{1f600}', accepted: false },
    { name: 'combining 100 graphemes', value: 'a\u0301'.repeat(100), accepted: true },
    { name: 'combining 101 graphemes', value: 'a\u0301'.repeat(101), accepted: false },
    { name: 'lone high 200', value: '\ud800'.repeat(200), accepted: true },
    { name: 'lone high 201', value: '\ud800'.repeat(201), accepted: false },
    { name: 'lone low 200', value: '\udfff'.repeat(200), accepted: true },
    { name: 'lone low 201', value: '\udfff'.repeat(201), accepted: false },
    { name: 'separated high 100', value: '\ud800\u0000'.repeat(100), accepted: true },
    { name: 'separated high 101', value: '\ud800\u0000'.repeat(101), accepted: false },
    { name: 'reversed pair plus BMP 198', value: '\udfff\ud800' + 'x'.repeat(198), accepted: true },
    {
      name: 'reversed pair plus BMP 199',
      value: '\udfff\ud800' + 'x'.repeat(199),
      accepted: false,
    },
    {
      name: 'astral 199 plus lone high',
      value: '\u{1f600}'.repeat(199) + '\ud800',
      accepted: true,
    },
    {
      name: 'astral 200 plus lone high',
      value: '\u{1f600}'.repeat(200) + '\ud800',
      accepted: false,
    },
    { name: 'NUL 200', value: '\u0000'.repeat(200), accepted: true },
    { name: 'NUL 201', value: '\u0000'.repeat(201), accepted: false },
    { name: 'space 200', value: ' '.repeat(200), accepted: true },
    { name: 'space 201', value: ' '.repeat(201), accepted: false },
    { name: 'large diagnostic string', value: 'x'.repeat(1_000_000), accepted: false },
  ])('matches unchanged IPC code-point counting: $name', ({ value, accepted }) => {
    expect(isNoteId(value)).toBe(accepted)
    for (const schema of [
      getInput[0],
      deleteInput[0],
      listByProblemInput[0],
      getForDeleteInput[0],
    ]) {
      expect(schema.safeParse(value).success).toBe(accepted)
    }
  })
})
