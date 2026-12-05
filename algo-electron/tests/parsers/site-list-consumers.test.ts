import { afterEach, expect, it } from 'vitest'
import { findMatchingEnabledSite } from '../../electron/parsers/enabledSites'
import {
  getAdapterForUrl,
  parseUrl,
  registerAdapter,
  setEnabledSitesFetcher,
  type EnabledSiteConfig,
} from '../../electron/parsers/registry'

const url = 'https://example.test/p/42'
function site(id: string | null, adapter?: string): EnabledSiteConfig {
  return { id, enabled: true, domains: ['example.test'], adapter, problemUrlPatterns: ['/p/{id}'] }
}
afterEach(() => setEnabledSitesFetcher(() => []))

it('keeps the first enabled nullable row and suppresses config-only null identities', () => {
  const first = site(null)
  setEnabledSitesFetcher(() => [first, site('later')])
  expect(findMatchingEnabledSite(url)).toBe(first)
  expect(parseUrl(url)).toBeNull()
  expect(getAdapterForUrl(url)).toBeNull()
  setEnabledSitesFetcher(() => [{ ...first, enabled: false }, site('later')])
  expect(parseUrl(url)).toMatchObject({ platform: 'later', platformProblemId: '42' })
})

it('preserves string config identity including empty, whitespace and literal null strings', () => {
  for (const id of ['', ' ', 'null', 'valid']) {
    setEnabledSitesFetcher(() => [site(id), site(null)])
    expect(parseUrl(url)).toMatchObject({
      platform: id,
      platformProblemId: '42',
      canonicalUrl: url,
    })
  }
})

it('lets a nullable row use its explicit custom adapter in both entry points', () => {
  const adapter = {
    id: 'site-list-custom',
    match: (candidate: string) => candidate === url,
    parse: () => ({
      platform: 'custom-platform',
      platformProblemId: 'custom-id',
      canonicalUrl: url,
      confidence: 'url' as const,
    }),
  }
  registerAdapter(adapter)
  setEnabledSitesFetcher(() => [site(null, adapter.id), site('later')])
  expect(getAdapterForUrl(url)).toBe(adapter)
  expect(parseUrl(url)).toEqual(adapter.parse())
  expect(parseUrl(`${url}/other`)).toBeNull()
})

it.each([undefined, '', 'codeforces', 'unknown-runtime-id'])(
  'preserves runtime URL fallback for nullable ID and adapter %j',
  (adapter) => {
    const runtimeUrl = 'https://codeforces.com/problemset/problem/123/A'
    setEnabledSitesFetcher(() => [
      { id: null, enabled: true, domains: ['codeforces.com'], adapter },
    ])
    expect(getAdapterForUrl(runtimeUrl)?.id).toBe('codeforces')
    expect(parseUrl(runtimeUrl)).toMatchObject({
      platform: 'codeforces',
      platformProblemId: '123A',
    })
  },
)

it('retains runtime fallback when an explicit custom adapter declines a known URL', () => {
  registerAdapter({ id: 'site-list-declines', match: () => false, parse: () => null })
  const runtimeUrl = 'https://codeforces.com/problemset/problem/123/A'
  setEnabledSitesFetcher(() => [
    { id: null, enabled: true, domains: ['codeforces.com'], adapter: 'site-list-declines' },
  ])
  expect(getAdapterForUrl(runtimeUrl)?.id).toBe('codeforces')
  expect(parseUrl(runtimeUrl)?.platform).toBe('codeforces')
})

it('does not fall through to a later custom site after the first null config-only match', () => {
  registerAdapter({
    id: 'site-list-later',
    parse: () => ({
      platform: 'later',
      platformProblemId: '42',
      canonicalUrl: url,
      confidence: 'url',
    }),
  })
  setEnabledSitesFetcher(() => [site(null), site('valid', 'site-list-later')])
  expect(getAdapterForUrl(url)).toBeNull()
  expect(parseUrl(url)).toBeNull()
})
