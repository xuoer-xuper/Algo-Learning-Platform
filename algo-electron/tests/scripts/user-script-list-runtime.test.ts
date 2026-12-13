import { afterEach, expect, it, vi } from 'vitest'
import { UserScriptService } from '../../electron/scripts/UserScriptService'
import { UserScriptRuntime } from '../../electron/scripts/UserScriptRuntime'
import { buildUserScriptCompiledCatalogPreload } from '../../electron/scripts/userScriptCompiledCatalog'
import { buildUserScriptMainWorldRuntime } from '../../electron/scripts/userScriptMainWorldRuntime'
import type { SiteConfigReadData } from '../../electron/db/repositories/siteRepository'
import { script, silentLogger } from './user-script-list-fixture'

afterEach(() => vi.restoreAllMocks())
it('retains null service definitions/matches while runtime skips only null before child hydration and snapshots', () => {
  const rows = [
    script({ id: null, name: 'Anonymous1' }),
    script(),
    script({ id: null, name: 'Anonymous2' }),
  ]
  const getEnabledScripts = vi.fn(() => rows)
  const service = new UserScriptService({ getEnabledScripts, getEnabledSites: () => [] })
  const listValues = vi.fn((id: string) => [
    { id: 'value', script_id: id, value_key: 'seed', value: 7, created_at: 0, updated_at: 0 },
  ])
  const listResources = vi.fn(() => [])
  const setValue = vi.fn()
  const warn = vi.fn()
  const runtime = new UserScriptRuntime({
    userScriptService: service,
    listValues,
    listResources,
    setValue,
    deleteValue: vi.fn(),
    logger: silentLogger({ warn }),
  })
  const listener = vi.fn()
  runtime.addGenerationChangeListener(listener)
  runtime.refresh()
  expect(service.getEnabledScriptsSnapshot()).toEqual(rows)
  expect(service.getMatchingScripts('https://example.com/problem')).toEqual(rows)
  expect(listValues.mock.calls).toEqual([['valid']])
  expect(listResources.mock.calls).toEqual([['valid']])
  expect(warn.mock.calls).toEqual([
    ['userscript.runtime-script-id-missing', { scriptName: 'Anonymous1' }],
    ['userscript.runtime-script-id-missing', { scriptName: 'Anonymous2' }],
  ])
  expect(listener.mock.calls).toEqual([[1]])
  const catalog = runtime.getCatalogSnapshot()
  expect(catalog.scripts.map((row) => row.id)).toEqual(['valid'])
  expect(runtime.getNavigationSnapshot('https://example.com/problem', true)).toEqual(catalog)
  expect(buildUserScriptCompiledCatalogPreload(catalog).rejectedScriptIds).toEqual([])
  expect(warn).toHaveBeenCalledTimes(2)
  expect(() => Reflect.apply(runtime.setValue, runtime, [null, 'blocked', 1])).toThrow(
    /not enabled/,
  )
  expect(() => Reflect.apply(runtime.deleteValue, runtime, [null, 'blocked'])).toThrow(
    /not enabled/,
  )
  expect(setValue).not.toHaveBeenCalled()
  runtime.setValue('valid', 'proof', 42)
  expect(setValue).toHaveBeenCalledWith('valid', 'proof', 42)
  runtime.refresh()
  expect(warn).toHaveBeenCalledTimes(4)
  expect(listener.mock.calls).toEqual([[1], [2]])
})
it('bounds only the new missing-ID warning while retaining a long stored name and valid sibling', () => {
  const prefix = '😀'.repeat(128)
  const storedName = `${prefix}${'unbounded stored suffix'.repeat(1_000)}`
  const anonymous = script({ id: null, name: storedName })
  const service = new UserScriptService({
    getEnabledScripts: () => [anonymous, script()],
    getEnabledSites: () => [],
  })
  const listValues = vi.fn(() => [])
  const listResources = vi.fn(() => [])
  const warn = vi.fn()
  const runtime = new UserScriptRuntime({
    userScriptService: service,
    listValues,
    listResources,
    logger: silentLogger({ warn }),
  })
  runtime.refresh()
  expect(service.getEnabledScriptsSnapshot()[0].name).toBe(storedName)
  expect(service.getMatchingScripts('https://example.com/')[0].name).toBe(storedName)
  expect(runtime.getCatalogSnapshot().scripts.map((row) => row.id)).toEqual(['valid'])
  expect(runtime.getNavigationSnapshot('https://example.com/', true).scripts[0].id).toBe('valid')
  expect(listValues.mock.calls).toEqual([['valid']])
  expect(listResources.mock.calls).toEqual([['valid']])
  expect(prefix.length).toBe(256)
  expect(warn.mock.calls).toEqual([
    ['userscript.runtime-script-id-missing', { scriptName: prefix }],
  ])
})
it('snapshot guard works before runtime refresh, preserving noframes filtering and parsing order', () => {
  const nullScript = script({ id: null })
  const valid = script({ noframes: true })
  const service = new UserScriptService({
    getEnabledScripts: () => [nullScript, valid],
    getEnabledSites: () => [],
  })
  const runtime = new UserScriptRuntime({
    userScriptService: service,
    listValues: () => {
      throw new Error('not hydrated')
    },
    listResources: () => {
      throw new Error('not hydrated')
    },
    logger: silentLogger(),
  })
  expect(runtime.getCatalogSnapshot().scripts.map((row) => row.id)).toEqual(['valid'])
  expect(runtime.getNavigationSnapshot('https://example.com/', false).scripts).toEqual([])
  const metadataFailure = { metadata: true }
  Object.defineProperty(nullScript, 'code', {
    get() {
      throw metadataFailure
    },
  })
  expect(() => runtime.getCatalogSnapshot()).toThrow(metadataFailure)
})
it('preserves null rule validation, site precedence, exclusion, file fallback and reset on failures', () => {
  const trace: string[] = []
  const bound = script({
    id: null,
    file_path: '/synthetic/file',
    site_ids_json: '["site"]',
    match_urls_json: '["https://ignored.test/*"]',
    exclude_rules_json: '["https://example.com/excluded"]',
  })
  const site: SiteConfigReadData = {
    id: 'site',
    name: 'Site',
    domains: ['example.com'],
    homeUrl: '',
    enabled: true,
    problemUrlPatterns: [],
    submitUrlPatterns: [],
    loginUrlPatterns: [],
    loginUsernameSelectors: [],
    loginPasswordSelectors: [],
    cookiePolicy: 'persistent',
    adapter: undefined,
    isBuiltin: false,
  }
  const rows = [bound, script({ id: null, name: 'bad', match_urls_json: '{' })]
  const service = new UserScriptService({
    getEnabledScripts: () => {
      trace.push('scripts')
      return rows
    },
    getEnabledSites: () => {
      trace.push('sites')
      return [site]
    },
    fileExists: () => {
      trace.push('exists')
      return true
    },
    readFile: () => {
      trace.push('read')
      throw new Error('file fallback')
    },
  })
  service.refresh()
  expect(trace).toEqual(['scripts', 'sites', 'exists', 'read'])
  expect(service.getEnabledScriptsSnapshot()).toEqual([bound])
  expect(service.getMatchingScripts('https://example.com/allowed')).toEqual([bound])
  expect(service.getMatchingScripts('https://example.com/excluded')).toEqual([])
  expect(service.getMatchingScripts('https://ignored.test/')).toEqual([])
  Object.defineProperty(bound, 'match_urls_json', {
    get() {
      throw new Error('read failure')
    },
  })
  const runtime = new UserScriptRuntime({ userScriptService: service, logger: silentLogger() })
  const listener = vi.fn()
  runtime.addGenerationChangeListener(listener)
  expect(() => runtime.refresh()).toThrow('read failure')
  expect(service.getEnabledScriptsSnapshot()).toEqual([])
  expect(listener).toHaveBeenCalledWith(1)
})
it.each(['', ' ', 'x'.repeat(201), '😀'.repeat(101)])(
  'keeps non-null runtime ID validation unchanged: %s',
  (id) => {
    const service = new UserScriptService({
      getEnabledScripts: () => [script({ id })],
      getEnabledSites: () => [],
    })
    const listValues = vi.fn(() => [])
    const runtime = new UserScriptRuntime({
      userScriptService: service,
      listValues,
      listResources: () => [],
      logger: silentLogger(),
    })
    runtime.refresh()
    expect(listValues).toHaveBeenCalledWith(id)
    expect(runtime.getCatalogSnapshot().scripts[0].id).toBe(id)
    expect(() => buildUserScriptCompiledCatalogPreload(runtime.getCatalogSnapshot())).toThrow(
      /script.id must be/,
    )
  },
)
it('still rejects direct diagnostic null compiler input before its per-script catch', () => {
  expect(() =>
    Reflect.apply(buildUserScriptMainWorldRuntime, undefined, [
      {
        handshakeId: 'test',
        targetOrigin: 'https://example.com',
        generation: 1,
        scripts: [{ id: null, name: 'Null', grants: [], source: '' }],
      },
    ]),
  ).toThrow(/script.id must be/)
})

it('uses a portless strict match rule for localhost execution fixtures', () => {
  const service = new UserScriptService({
    getEnabledScripts: () => [script({ match_urls_json: '["http://127.0.0.1/*"]' })],
    getEnabledSites: () => [],
  })
  expect(service.getMatchingScripts('http://127.0.0.1:43123/').map((row) => row.id)).toEqual([
    'valid',
  ])
})
