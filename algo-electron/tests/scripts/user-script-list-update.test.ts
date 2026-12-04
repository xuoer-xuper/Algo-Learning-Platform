import { expect, it, vi } from 'vitest'
import { UserScriptUpdateService } from '../../electron/scripts/UserScriptUpdateService'
import type { UserScript } from '../../electron/db/repositories/userScript/types'
import { script, silentLogger, source } from './user-script-list-fixture'

it.each([true, false])(
  'skips every null row before eligibility/URL/state/clock work with force=%s',
  async (force) => {
    const rows = [
      script({ id: null, name: 'First', version: 'old' }),
      script({ id: null, name: 'Second', version: null, auto_update_enabled: false }),
    ]
    for (const row of rows) {
      for (const key of ['auto_update_enabled', 'update_url', 'download_url', 'last_install_url']) {
        Object.defineProperty(row, key, {
          get() {
            throw new Error(`Unexpected null eligibility: ${key}`)
          },
        })
      }
    }
    const unexpected = vi.fn((): never => {
      throw new Error('Unexpected null effect')
    })
    const service = new UserScriptUpdateService({
      fetch: unexpected,
      clock: unexpected,
      scriptsDirectory: 'synthetic',
      onUpdated: unexpected,
      dependencies: {
        getAllScripts: () => rows,
        getScriptById: unexpected,
        getUpdateState: unexpected,
        prepareResources: unexpected,
        persistInstall: unexpected,
        markChecking: unexpected,
        markAvailable: unexpected,
        markCurrent: unexpected,
        markError: unexpected,
        logger: silentLogger(),
      },
    })
    const summary = await service.checkAll(force)
    expect(summary).toEqual({
      checked: 0,
      updated: 0,
      current: 0,
      skipped: 2,
      failed: 0,
      results: rows.map((row) => ({
        scriptId: null,
        name: row.name,
        status: 'skipped',
        previousVersion: row.version,
        version: row.version,
      })),
    })
    expect(unexpected).not.toHaveBeenCalled()
  },
)
it.each([true, false])(
  'retains mixed order/counts and valid-sibling checking with force=%s',
  async (force) => {
    const valid: UserScript = { ...script(), id: 'valid' }
    const disabled: UserScript = { ...script({ auto_update_enabled: false }), id: 'disabled' }
    const rows = [
      script({ id: null, name: 'Before', version: 'before' }),
      valid,
      script({ id: null, name: 'After', version: 'after' }),
      disabled,
    ]
    const getScriptById = vi.fn((id: string) => (id === 'valid' ? valid : null))
    const getUpdateState = vi.fn(() => null)
    const markChecking = vi.fn()
    const markCurrent = vi.fn()
    const markAvailable = vi.fn()
    const markError = vi.fn()
    const persistInstall = vi.fn(async () => 'valid')
    const onUpdated = vi.fn()
    const clock = vi.fn(() => new Date(100))
    const fetch = vi.fn(async () => new Response(source('Helper', '1.0.0')))
    const service = new UserScriptUpdateService({
      fetch,
      clock,
      scriptsDirectory: 'synthetic',
      onUpdated,
      dependencies: {
        getAllScripts: () => rows,
        getScriptById,
        getUpdateState,
        markChecking,
        markCurrent,
        markAvailable,
        markError,
        persistInstall,
        prepareResources: async () => [],
        logger: silentLogger(),
      },
    })
    const summary = await service.checkAll(force)
    expect(summary).toMatchObject({ checked: 1, updated: 0, current: 1, skipped: 3, failed: 0 })
    expect(summary.results.map((row) => [row.scriptId, row.name, row.status])).toEqual([
      [null, 'Before', 'skipped'],
      ['valid', 'Helper', 'current'],
      [null, 'After', 'skipped'],
      ['disabled', 'Helper', 'skipped'],
    ])
    expect(
      summary.results
        .filter((row) => row.status !== 'skipped')
        .every((row) => typeof row.scriptId === 'string'),
    ).toBe(true)
    expect(summary.results.every((row) => !Object.hasOwn(row, 'error'))).toBe(true)
    expect(getScriptById.mock.calls).toEqual([['valid']])
    expect(getUpdateState.mock.calls).toEqual(force ? [['valid']] : [['valid'], ['valid']])
    expect(markChecking).toHaveBeenCalledWith('valid')
    expect(markCurrent.mock.calls[0]?.[0]).toBe('valid')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(clock).toHaveBeenCalledTimes(1)
    expect(markAvailable).not.toHaveBeenCalled()
    expect(markError).not.toHaveBeenCalled()
    expect(persistInstall).not.toHaveBeenCalled()
    expect(onUpdated).not.toHaveBeenCalled()
  },
)
it('preserves due-state skips and missing string-ID detail outcomes', async () => {
  const valid: UserScript = { ...script(), id: 'valid' }
  const fetch = vi.fn(async () => new Response(source()))
  const clock = vi.fn(() => new Date(1))
  const getScriptById = vi.fn(() => null)
  const service = new UserScriptUpdateService({
    fetch,
    clock,
    scriptsDirectory: 'synthetic',
    dependencies: {
      getAllScripts: () => [script({ id: null }), valid],
      getScriptById,
      getUpdateState: () => ({
        id: 'state',
        script_id: 'valid',
        last_checked_at: 0,
        next_check_at: 100,
        etag: null,
        last_modified: null,
        available_version: null,
        status: 'idle',
        last_error: null,
        created_at: 0,
        updated_at: 0,
      }),
      logger: silentLogger(),
    },
  })
  expect((await service.checkAll(false)).skipped).toBe(2)
  expect(getScriptById).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
  expect(clock).toHaveBeenCalledTimes(1)
  expect(await service.checkScript('missing')).toEqual({
    scriptId: 'missing',
    name: '',
    status: 'skipped',
    previousVersion: null,
    version: null,
  })
})
