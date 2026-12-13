import { ipcRenderer } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetElectronMock } from '../electron/electronMock'
import * as service from '../../electron/notes/NoteService'
import { registerNotesIpc } from '../../electron/ipc/registerNotesIpc'
import { IPC_CHANNELS } from '../../src/shared/constants/channels'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'

vi.mock('../../electron/ipc/trustedSender', async () => {
  const { createTrustedSenderDouble } = await import('./trustedSenderDouble')
  return { ipcMain: createTrustedSenderDouble() }
})

vi.mock('../../electron/notes/NoteService', () => ({
  createNote: vi.fn(),
  deleteNote: vi.fn(),
  deleteNotesByProblem: vi.fn(),
  getNotesByProblem: vi.fn(),
  getNotesByProblemForDelete: vi.fn(),
  getNoteWithContent: vi.fn(),
  openNotesDir: vi.fn(),
  saveNoteImage: vi.fn(),
  updateNoteContent: vi.fn(),
  updateNoteTitle: vi.fn(),
  updateNoteType: vi.fn(),
}))

beforeEach(() => {
  resetElectronMock()
  vi.resetAllMocks()
})

const NOTE: service.NoteListItem = {
  id: null,
  problem_id: 'parent',
  title: 'Original title',
  file_path: 'synthetic/note.md',
  note_type: '__proto__',
  content: 'cached',
  word_count: 19,
  created_at: 0,
  updated_at: 7,
}
const operations = [
  [IPC_CHANNELS.NOTES.LIST_BY_PROBLEM, service.getNotesByProblem],
  [IPC_CHANNELS.NOTES.GET_FOR_DELETE, service.getNotesByProblemForDelete],
] as const

describe('notes read IPC forwarding', () => {
  it.each(operations)(
    'preserves all rows and extra fields on %s without notifications',
    async (channel, read) => {
      const rows = [
        { ...NOTE, diagnosticExtra: 'not output-parsed' },
        { ...NOTE, diagnosticExtra: 'second null ID' },
        { ...NOTE, id: '', note_type: 'constructor' },
      ]
      vi.mocked(read).mockReturnValue(rows)
      const legacy = vi.fn()
      const changed = vi.fn()
      const off = subscribeDataChanges(changed)
      registerNotesIpc({ notifyProblemsUpdated: legacy })
      try {
        expect(await ipcRenderer.invoke(channel, 'parent')).toBe(rows)
        expect(read).toHaveBeenCalledExactlyOnceWith('parent')
        expect(legacy).not.toHaveBeenCalled()
        expect(changed).not.toHaveBeenCalled()
        expect(service.createNote).not.toHaveBeenCalled()
        expect(service.deleteNotesByProblem).not.toHaveBeenCalled()
      } finally {
        off()
      }
    },
  )

  it.each([null, NOTE])('forwards detail %j without parsing or notifying', async (value) => {
    const returned = value === null ? null : { ...value, diagnosticExtra: true }
    vi.mocked(service.getNoteWithContent).mockReturnValue(returned)
    const legacy = vi.fn()
    const changed = vi.fn()
    const off = subscribeDataChanges(changed)
    registerNotesIpc({ notifyProblemsUpdated: legacy })
    try {
      expect(await ipcRenderer.invoke(IPC_CHANNELS.NOTES.GET, 'requested-id')).toBe(returned)
      expect(service.getNoteWithContent).toHaveBeenCalledExactlyOnceWith('requested-id')
      expect(legacy).not.toHaveBeenCalled()
      expect(changed).not.toHaveBeenCalled()
    } finally {
      off()
    }
  })

  it.each([...operations, [IPC_CHANNELS.NOTES.GET, service.getNoteWithContent]] as const)(
    'propagates exact service errors on %s without a legacy callback',
    async (channel, read) => {
      const sentinel = { message: 'read failed' }
      vi.mocked(read).mockImplementation(() => {
        throw sentinel
      })
      const legacy = vi.fn()
      registerNotesIpc({ notifyProblemsUpdated: legacy })
      await expect(ipcRenderer.invoke(channel, 'requested-id')).rejects.toBe(sentinel)
      expect(read).toHaveBeenCalledExactlyOnceWith('requested-id')
      expect(legacy).not.toHaveBeenCalled()
    },
  )

  it.each([null, '', 'x'.repeat(201), 7, {}, undefined])(
    'retains request validation for malformed read ID %j',
    async (id) => {
      registerNotesIpc()
      for (const channel of [
        IPC_CHANNELS.NOTES.GET,
        IPC_CHANNELS.NOTES.LIST_BY_PROBLEM,
        IPC_CHANNELS.NOTES.GET_FOR_DELETE,
      ]) {
        await expect(ipcRenderer.invoke(channel, id)).rejects.toThrow(
          'Rejected IPC sender (payload)',
        )
      }
      expect(service.getNoteWithContent).not.toHaveBeenCalled()
      expect(service.getNotesByProblem).not.toHaveBeenCalled()
      expect(service.getNotesByProblemForDelete).not.toHaveBeenCalled()
    },
  )

  it.each([' \t\n', '\0', '\ud800'])('keeps the existing accepted raw string %j', async (id) => {
    vi.mocked(service.getNoteWithContent).mockReturnValue(null)
    registerNotesIpc()
    expect(await ipcRenderer.invoke(IPC_CHANNELS.NOTES.GET, id)).toBeNull()
    expect(service.getNoteWithContent).toHaveBeenCalledExactlyOnceWith(id)
  })
})
