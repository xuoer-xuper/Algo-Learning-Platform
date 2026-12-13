import type { UserScriptRead } from '../../electron/db/repositories/userScript/types'
import type { Logger } from '../../electron/shared/logger'

export function script(overrides: Partial<UserScriptRead> = {}): UserScriptRead {
  return {
    id: 'valid',
    name: 'Helper',
    namespace: 'test.namespace',
    identity_name: 'Helper',
    description: null,
    version: '1.0.0',
    match_urls_json: '["https://example.com/*"]',
    include_rules_json: '[]',
    exclude_rules_json: '[]',
    exclude_match_rules_json: '[]',
    grant_json: '["GM_getValue","GM_setValue"]',
    connect_json: '[]',
    noframes: false,
    run_at: 'document-start',
    update_url: 'https://example.com/helper.user.js',
    download_url: null,
    last_install_url: null,
    antifeature_json: '[]',
    icon_url: null,
    code: 'globalThis.__scriptResult = GM_getValue("seed", 0)',
    file_path: null,
    site_ids_json: '[]',
    enabled: true,
    auto_update_enabled: true,
    created_at: 0,
    updated_at: 1,
    deleted_at: null,
    ...overrides,
  }
}
export function silentLogger(overrides: Partial<Logger> = {}): Logger {
  return {
    debug() {},
    info() {},
    warn() {},
    error() {},
    fatal() {},
    getLogFilePath: () => null,
    ...overrides,
  }
}
export function source(name = 'Helper', version = '2.0.0', extra: string[] = []): string {
  return [
    '// ==UserScript==',
    `// @name ${name}`,
    '// @namespace test.namespace',
    `// @version ${version}`,
    '// @match https://example.com/*',
    ...extra,
    '// ==/UserScript==',
    'globalThis.__installed = true',
  ].join('\n')
}
