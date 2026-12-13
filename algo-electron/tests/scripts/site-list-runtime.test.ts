import { expect, it, vi } from 'vitest'
import type { SiteConfigReadData } from '../../electron/db/repositories/siteRepository'
import type { UserScript } from '../../electron/db/repositories/userScript/types'
import { UserScriptService } from '../../electron/scripts/UserScriptService'

function script(id: string, siteIds: string[]): UserScript {
  return {
    id,
    name: id,
    namespace: '',
    identity_name: id,
    description: null,
    version: '1.0.0',
    match_urls_json: '["https://example.test/*"]',
    include_rules_json: '[]',
    exclude_rules_json: '[]',
    exclude_match_rules_json: '[]',
    grant_json: '[]',
    connect_json: '[]',
    noframes: false,
    run_at: 'document-idle',
    update_url: null,
    download_url: null,
    last_install_url: null,
    antifeature_json: '[]',
    icon_url: null,
    code: `// ==UserScript==\n// @name ${id}\n// ==/UserScript==\nvoid 0`,
    file_path: null,
    site_ids_json: JSON.stringify(siteIds),
    enabled: true,
    auto_update_enabled: true,
    created_at: 0,
    updated_at: 0,
    deleted_at: null,
  }
}
function site(id: string | null, enabled = true): SiteConfigReadData {
  return {
    id,
    enabled,
    name: 'Synthetic',
    domains: ['example.test'],
    homeUrl: 'https://example.test',
    isBuiltin: false,
  }
}

it('null rows cannot match string bindings, including literal null and stored empty strings', () => {
  const scripts = [
    script('literal', ['null']),
    script('empty', ['']),
    script('valid', ['valid']),
    script('unbound', []),
  ]
  const state = { sites: [site(null), site(null)] }
  const fetch = vi.fn(() => state.sites)
  const service = new UserScriptService({
    getEnabledScripts: () => scripts,
    getEnabledSites: fetch,
  })
  expect(service.getMatchingScripts('https://example.test/p')).toEqual([scripts[3]])
  state.sites = [site(null), site('null'), site(''), site('valid')]
  expect(service.getMatchingScripts('https://example.test/p')).toEqual([scripts[3]])
  expect(fetch).toHaveBeenCalledTimes(1)
  service.refresh()
  expect(service.getMatchingScripts('https://sub.example.test/p').map((row) => row.id)).toEqual([
    'literal',
    'empty',
    'valid',
  ])
  expect(service.getMatchingScripts('https://example.test/p')).toEqual(scripts)
  expect(fetch).toHaveBeenCalledTimes(2)
  state.sites = [site(null), site('valid', false)]
  service.refresh()
  expect(service.getMatchingScripts('https://example.test/p')).toEqual([scripts[3]])
})

it('retains exact string matching without coercion, trimming or a site-ID length policy', () => {
  const ids = ['', ' ', 'x'.repeat(201), 'x'.repeat(513)]
  const scripts = ids.map((id, index) => script(String(index), [id]))
  const service = new UserScriptService({
    getEnabledScripts: () => scripts,
    getEnabledSites: () => [site(null), ...ids.map((id) => site(id))],
  })
  expect(service.getMatchingScripts('https://example.test/p')).toEqual(scripts)
  expect(service.getMatchingScripts('https://badexample.test/p')).toEqual([])
})
