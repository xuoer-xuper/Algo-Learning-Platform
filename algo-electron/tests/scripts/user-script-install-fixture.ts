import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type Database from 'better-sqlite3'
import { afterEach, beforeEach, vi } from 'vitest'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import { getAllScripts } from '../../electron/db/repositories/userScriptRepository'
import type { PreparedUserScriptResource } from '../../electron/scripts/UserScriptResourceCache'
import {
  decideUserScriptImport,
  type UserScriptImportDecision,
} from '../../electron/scripts/userScriptImport'
import { subscribeDataChanges } from '../../electron/shared/dataEvents'

// Shared real-database fixture for the user-script installer callers. Call once at the top
// level of a test file; it registers the per-test database, temporary directories, a fixed
// clock and an unsubscription pass, and returns the handles the tests read.
const PREFIX = 'script-install-fixture-'
export const NOW = 1_768_443_630_123
export const SOURCE_URL = 'https://example.test/helper.user.js'
export type StoredResource = Record<string, unknown> & {
  id: string | null
  script_id: string
  resource_kind: string
  resource_key: string
}
export type Topic = { tables: string[]; inTransaction: boolean; keys: string[] }

export function scriptCode(version = '1.0'): string {
  return [
    '// ==UserScript==',
    '// @name Helper',
    '// @namespace urn:install-fixture:test',
    `// @version ${version}`,
    '// @match https://example.test/*',
    '// ==/UserScript==',
    'void 0;',
  ].join('\n')
}

export function prepared(
  key: string,
  order = 0,
  overrides: Partial<PreparedUserScriptResource> = {},
): PreparedUserScriptResource {
  return {
    kind: 'resource',
    key,
    declarationOrder: order,
    sourceUrl: `https://example.test/${key}`,
    content: new Uint8Array([0, order, 255]),
    contentEncoding: 'binary',
    contentType: 'application/octet-stream',
    integrity: null,
    fetchedAt: 17 + order,
    ...overrides,
  }
}

export function installFixture() {
  let directory = ''
  let scriptsDirectory = ''
  let observeKeys: Database.Statement
  const handles: Database.Database[] = []
  const subscriptions: Array<() => void> = []

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), PREFIX))
    scriptsDirectory = path.join(directory, 'userscripts')
    fs.mkdirSync(scriptsDirectory)
    vi.spyOn(Date, 'now').mockReturnValue(NOW)
    handles.push(initDbAtPath(path.join(directory, 'db.sqlite')))
    // Prepared before any statement recording, so a listener's observation adds no statement.
    observeKeys = getDb()
      .prepare('SELECT resource_key FROM user_script_resources ORDER BY rowid')
      .pluck()
  })
  afterEach(() => {
    for (const off of subscriptions.splice(0)) off()
    try {
      closeDb()
      vi.restoreAllMocks()
      assert.ok(handles.every((handle) => !handle.open))
    } finally {
      // Still removed when an assertion above fails, but only the directory this hook made.
      assert.equal(path.dirname(path.resolve(directory)), path.resolve(os.tmpdir()))
      assert.ok(path.basename(directory).startsWith(PREFIX))
      fs.rmSync(directory, { recursive: true, force: true })
    }
  })

  return {
    get directory() {
      return directory
    },
    get scriptsDirectory() {
      return scriptsDirectory
    },
    handles,
    incoming(source: string): UserScriptImportDecision {
      return decideUserScriptImport({
        code: source,
        sourceFileName: 'source.user.js',
        existingScripts: getAllScripts().map((script) => ({
          id: script.id,
          namespace: script.namespace,
          identityName: script.identity_name,
          version: script.version,
          filePath: script.file_path,
        })),
      })
    },
    destination(decision: UserScriptImportDecision): string {
      return path.join(scriptsDirectory, decision.fileName)
    },
    sourceFile(source: string): string {
      const file = path.join(directory, 'source.user.js')
      fs.writeFileSync(file, source, { flag: 'wx' })
      return file
    },
    stored(): StoredResource[] {
      return getDb()
        .prepare<[], StoredResource>('SELECT * FROM user_script_resources ORDER BY rowid')
        .all()
    },
    /** Subscribers are guarded: observations are collected here and asserted outside. */
    topics(): Topic[] {
      const events: Topic[] = []
      subscriptions.push(
        subscribeDataChanges((event) => {
          events.push({
            ...event,
            inTransaction: getDb().inTransaction,
            keys: observeKeys.all() as string[],
          })
        }),
      )
      return events
    },
    noTemporaryFiles(): void {
      assert.ok(fs.readdirSync(scriptsDirectory).every((name) => !name.endsWith('.tmp')))
    },
  }
}
