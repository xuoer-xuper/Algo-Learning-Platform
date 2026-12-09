import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import type { App, Session, WebContents } from 'electron'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CredentialCaptureService } from '../../electron/credentials/CredentialCaptureService'
import { CredentialAutofillCoordinator } from '../../electron/credentials/autofill/autofillServiceCore'
import { resolveCredentialAutofillTarget } from '../../electron/credentials/autofill/autofillPolicy'
import type { CredentialAutofillValue } from '../../electron/credentials/credentialVaultCore'
import type { SiteConfigReadData } from '../../electron/db/repositories/siteRepository'
import type { CredentialSummary } from '../../src/shared/types/credentials'

const loginUrl = 'https://example.test/login'
const summary: CredentialSummary = {
  credentialId: 'credential',
  siteId: 'valid',
  username: 'alice',
  displayName: null,
  masked: '********',
  lastUsedAt: null,
  createdAt: 0,
  updatedAt: 0,
}
const secret: CredentialAutofillValue = {
  credentialId: 'credential',
  siteId: 'valid',
  username: 'alice',
  password: 'synthetic-secret',
}

function site(id: string | null): SiteConfigReadData {
  return {
    id,
    name: 'Synthetic',
    domains: ['example.test'],
    homeUrl: 'https://example.test',
    enabled: true,
    isBuiltin: false,
    loginUrlPatterns: ['/login'],
  }
}

class Contents extends EventEmitter {
  readonly id = 1
  url = loginUrl
  destroyed = false
  send = vi.fn()
  constructor(readonly session: object = {}) {
    super()
  }
  getURL(): string {
    return this.url
  }
  isDestroyed(): boolean {
    return this.destroyed
  }
}

function deferred<T>() {
  let resolveValue: ((value: T) => void) | undefined
  const promise = new Promise<T>((resolve) => {
    resolveValue = resolve
  })
  return {
    promise,
    resolve(value: T) {
      assert.ok(resolveValue)
      resolveValue(value)
    },
  }
}

function autofill() {
  const state = { sites: [site(null), site('valid')] }
  const list = vi.fn((_siteId: string) => [summary])
  const getSecret = vi.fn(async (_id: string): Promise<CredentialAutofillValue | null> => secret)
  const select = vi.fn(async (): Promise<string | null> => 'credential')
  const coordinator = new CredentialAutofillCoordinator({
    getSites: () => state.sites,
    listCredentials: list,
    getForAutofill: getSecret,
    selectCredential: select,
  })
  const contents = new Contents()
  coordinator.attach(contents)
  return { state, list, getSecret, select, coordinator, contents }
}

const captureServices: CredentialCaptureService[] = []
afterEach(() => {
  for (const service of captureServices.splice(0)) service.dispose()
})

function capture() {
  const state = { sites: [site(null), site('valid')] }
  const app = new EventEmitter()
  const session = {}
  const list = vi.fn((_siteId?: string): CredentialSummary[] => [])
  const getSecret = vi.fn(async (_id: string): Promise<CredentialAutofillValue | null> => secret)
  const save = vi.fn(async () => summary)
  const host = {
    getWindowId: vi.fn(() => 'window'),
    showPrompt: vi.fn(() => true),
    setNoticeVisible: vi.fn(),
    sendResult: vi.fn(),
  }
  const service = new CredentialCaptureService(
    {
      app: app as unknown as Pick<App, 'on' | 'off'>,
      ojSession: session as Session,
    },
    {
      getSites: () => state.sites,
      vault: { list, getForAutofill: getSecret, save },
      captureHost: host,
    },
  )
  captureServices.push(service)
  service.attach()
  const contents = new Contents(session)
  app.emit('web-contents-created', {}, contents)
  const receive = () =>
    service.receiveCapture(contents as unknown as WebContents, {
      username: ' alice ',
      password: 'new-synthetic',
    })
  return { state, contents, list, getSecret, save, host, service, receive }
}

describe('nullable site matching does not widen credential scope', () => {
  it('keeps the null match and all URL/selector policy checks', () => {
    const configured = {
      ...site(null),
      loginUsernameSelectors: ['#user'],
      loginPasswordSelectors: ['#pass'],
    }
    expect(resolveCredentialAutofillTarget(loginUrl, configured)).toEqual({
      siteId: null,
      usernameSelectors: ['#user'],
      passwordSelectors: ['#pass'],
    })
    for (const url of [
      'http://example.test/login',
      'https://evil.test/login',
      'https://example.test/home',
      'https://user@example.test/login',
    ]) {
      expect(resolveCredentialAutofillTarget(url, configured)).toBeNull()
    }
    expect(resolveCredentialAutofillTarget(loginUrl, { ...configured, enabled: false })).toBeNull()
  })

  it('autofill stops at the first null match without list, secret, selection or fill', async () => {
    const ctx = autofill()
    expect(await ctx.coordinator.tryAutofill(ctx.contents)).toBe(false)
    expect(ctx.list).not.toHaveBeenCalled()
    expect(ctx.getSecret).not.toHaveBeenCalled()
    expect(ctx.select).not.toHaveBeenCalled()
    expect(ctx.contents.send).not.toHaveBeenCalled()
    ctx.state.sites.reverse()
    expect(await ctx.coordinator.tryAutofill(ctx.contents)).toBe(true)
    expect(ctx.list).toHaveBeenCalledExactlyOnceWith('valid')
    expect(ctx.contents.send).toHaveBeenCalledExactlyOnceWith(
      'oj-credentials:fill',
      expect.objectContaining({ siteId: 'valid' }),
    )
  })

  it('a null match preserves the filled key, unlike no target, and real navigation clears it', async () => {
    const ctx = autofill()
    ctx.state.sites = [site('valid')]
    expect(await ctx.coordinator.tryAutofill(ctx.contents)).toBe(true)
    ctx.state.sites.unshift(site(null))
    expect(await ctx.coordinator.tryAutofill(ctx.contents)).toBe(false)
    ctx.state.sites.shift()
    expect(await ctx.coordinator.tryAutofill(ctx.contents)).toBe(false)
    expect(ctx.getSecret).toHaveBeenCalledTimes(1)
    expect(ctx.contents.send).toHaveBeenCalledTimes(1)
    ctx.contents.emit('did-navigate')
    expect(await ctx.coordinator.tryAutofill(ctx.contents)).toBe(true)
    expect(ctx.contents.send).toHaveBeenCalledTimes(2)
    ctx.state.sites = []
    expect(await ctx.coordinator.tryAutofill(ctx.contents)).toBe(false)
    ctx.state.sites = [site('valid')]
    expect(await ctx.coordinator.tryAutofill(ctx.contents)).toBe(true)
  })

  it.each(['selection', 'secret'] as const)(
    'a null match invalidates an older pending %s request',
    async (stage) => {
      const ctx = autofill()
      ctx.state.sites = [site('valid')]
      const selection = deferred<string | null>()
      const value = deferred<CredentialAutofillValue | null>()
      if (stage === 'selection') {
        ctx.list.mockReturnValue([summary, { ...summary, credentialId: 'other' }])
        ctx.select.mockImplementation(() => selection.promise)
      } else ctx.getSecret.mockImplementation(() => value.promise)
      const first = ctx.coordinator.tryAutofill(ctx.contents)
      ctx.state.sites.unshift(site(null))
      expect(await ctx.coordinator.tryAutofill(ctx.contents)).toBe(false)
      selection.resolve('credential')
      value.resolve(secret)
      expect(await first).toBe(false)
      expect(ctx.list).toHaveBeenCalledExactlyOnceWith('valid')
      expect(ctx.contents.send).not.toHaveBeenCalled()
      if (stage === 'selection') expect(ctx.getSecret).not.toHaveBeenCalled()
    },
  )

  it.each(['', ' ', 'x'.repeat(513)])(
    'preserves existing Vault validation for non-null string case %#',
    async (id) => {
      const fill = autofill()
      fill.state.sites = [site(id), site('valid')]
      fill.list.mockImplementation(() => {
        throw new Error('Existing Vault validator')
      })
      expect(await fill.coordinator.tryAutofill(fill.contents)).toBe(false)
      expect(fill.list).toHaveBeenCalledExactlyOnceWith(id)
      const cap = capture()
      cap.state.sites = [site(id), site('valid')]
      cap.list.mockImplementation(() => {
        throw new Error('Existing Vault validator')
      })
      expect(await cap.receive()).toBe(false)
      expect(cap.list).toHaveBeenCalledExactlyOnceWith(id)
      expect(cap.host.showPrompt).not.toHaveBeenCalled()
    },
  )

  it('capture keeps window lookup but stops before Vault/prompt/save for a first null match', async () => {
    const ctx = capture()
    expect(await ctx.receive()).toBe(false)
    expect(ctx.host.getWindowId).toHaveBeenCalledExactlyOnceWith(ctx.contents)
    expect(ctx.list).not.toHaveBeenCalled()
    expect(ctx.getSecret).not.toHaveBeenCalled()
    expect(ctx.save).not.toHaveBeenCalled()
    ctx.contents.emit('did-navigate', {}, 'https://example.test/home')
    expect(ctx.host.showPrompt).not.toHaveBeenCalled()
    expect(ctx.service.getCurrentPrompt('window')).toBeNull()
    ctx.state.sites.reverse()
    expect(await ctx.receive()).toBe(true)
    expect(ctx.list).toHaveBeenCalledExactlyOnceWith('valid')
    ctx.contents.emit('did-navigate', {}, 'https://example.test/home')
    const prompt = ctx.service.getCurrentPrompt('window')
    assert.ok(prompt)
    expect(prompt).toMatchObject({ siteId: 'valid', username: 'alice' })
    expect(JSON.stringify(prompt)).not.toContain('new-synthetic')
    expect(await ctx.service.respondCapture('window', prompt.captureId, 'save')).toBe(true)
    expect(ctx.save).toHaveBeenCalledExactlyOnceWith({
      siteId: 'valid',
      username: 'alice',
      password: 'new-synthetic',
    })
  })

  it('capture null matching advances the generation before stopping and invalidates a pending secret read', async () => {
    const ctx = capture()
    ctx.state.sites = [site('valid')]
    ctx.list.mockReturnValue([summary])
    const value = deferred<CredentialAutofillValue | null>()
    ctx.getSecret.mockImplementation(() => value.promise)
    const first = ctx.receive()
    ctx.state.sites.unshift(site(null))
    expect(await ctx.receive()).toBe(false)
    value.resolve(secret)
    expect(await first).toBe(false)
    expect(ctx.host.getWindowId).toHaveBeenCalledTimes(2)
    expect(ctx.list).toHaveBeenCalledExactlyOnceWith('valid')
    ctx.contents.emit('did-navigate', {}, 'https://example.test/home')
    expect(ctx.host.showPrompt).not.toHaveBeenCalled()
    expect(ctx.save).not.toHaveBeenCalled()
  })

  it('retains capture navigation revalidation after a valid first match', async () => {
    const ctx = capture()
    ctx.state.sites = [site('valid'), site(null)]
    expect(await ctx.receive()).toBe(true)
    ctx.state.sites = [site(null)]
    ctx.contents.emit('did-navigate', {}, 'https://example.test/home')
    expect(ctx.host.showPrompt).not.toHaveBeenCalled()
    expect(ctx.service.getCurrentPrompt('window')).toBeNull()
    expect(ctx.save).not.toHaveBeenCalled()
  })
})
