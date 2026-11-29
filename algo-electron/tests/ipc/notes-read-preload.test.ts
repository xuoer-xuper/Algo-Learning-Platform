import { ipcRenderer } from 'electron'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { IPC_CHANNELS } from '../../src/shared/constants/channels'
import type { NoteReadRecord, NoteRecord } from '../../src/shared/types/notes'
import { exposedMainWorld, resetElectronMock } from '../electron/electronMock'

let api: typeof window.api

beforeAll(async () => {
  resetElectronMock()
  await import('../../src/preload/index')
  const exposed = exposedMainWorld.get('api')
  if (!exposed || typeof exposed !== 'object') throw new Error('Missing preload API')
  api = exposed as typeof window.api
})

afterEach(() => vi.restoreAllMocks())

const read: NoteReadRecord & { file_path: string; created_at: number } = Object.freeze({
  id: null,
  problem_id: null,
  title: 'Stored note',
  content: '',
  note_type: '__proto__',
  word_count: 0,
  updated_at: 0,
  file_path: 'notes/stored.md',
  created_at: -1,
})
const created: NoteRecord & { file_path: string; created_at: number } = Object.freeze({
  ...read,
  id: 'created-note',
  note_type: 'solution',
})

describe('notes read/create preload forwarding', () => {
  it.each([
    ['listByProblem', IPC_CHANNELS.NOTES.LIST_BY_PROBLEM],
    ['getForDelete', IPC_CHANNELS.NOTES.GET_FOR_DELETE],
  ] as const)(
    'forwards %s with nullable rows and no output mapping or filtering',
    async (method, channel) => {
      const rows = [read, { ...read, id: '' }, { ...read, id: 'x'.repeat(201) }]
      const invoke = vi.spyOn(ipcRenderer, 'invoke').mockResolvedValue(rows)
      const problemId = ' problem\u0000id '
      const result = await api.notes[method](problemId)
      expect(invoke).toHaveBeenCalledExactlyOnceWith(channel, problemId)
      expect(result).toBe(rows)
      expect(result[0]).toBe(read)
      expect(result.map((row) => row.id)).toEqual([null, '', 'x'.repeat(201)])
      expect(result[0]).toHaveProperty('file_path', 'notes/stored.md')
    },
  )

  it('forwards detail and missing detail without rewriting the stored identity', async () => {
    const invoke = vi
      .spyOn(ipcRenderer, 'invoke')
      .mockResolvedValueOnce(read)
      .mockResolvedValueOnce(null)
    expect(await api.notes.get('\ud800')).toBe(read)
    expect(await api.notes.get('missing')).toBeNull()
    expect(invoke.mock.calls).toEqual([
      [IPC_CHANNELS.NOTES.GET, '\ud800'],
      [IPC_CHANNELS.NOTES.GET, 'missing'],
    ])
  })

  it('keeps create input and its string-ID output untouched', async () => {
    const input = Object.freeze({
      problemId: 'problem',
      title: 'Created',
      content: '',
      noteType: 'solution' as const,
    })
    const invoke = vi.spyOn(ipcRenderer, 'invoke').mockResolvedValue(created)
    const result = await api.notes.create(input)
    expect(invoke).toHaveBeenCalledExactlyOnceWith(IPC_CHANNELS.NOTES.CREATE, input)
    expect(invoke.mock.calls[0][1]).toBe(input)
    expect(result).toBe(created)
    expect(result.id).toBe('created-note')
    expect(result).toHaveProperty('file_path', 'notes/stored.md')
  })

  it('preserves rejected read and create invocations without a catch or fallback', async () => {
    const error = new Error('native read/create failure')
    const invoke = vi.spyOn(ipcRenderer, 'invoke').mockRejectedValue(error)
    await expect(api.notes.listByProblem('problem')).rejects.toBe(error)
    await expect(api.notes.getForDelete('problem')).rejects.toBe(error)
    await expect(api.notes.get('note')).rejects.toBe(error)
    await expect(
      api.notes.create({
        problemId: 'problem',
        title: 'Created',
        content: null,
        noteType: 'solution',
      }),
    ).rejects.toBe(error)
    expect(invoke).toHaveBeenCalledTimes(4)
  })
})
