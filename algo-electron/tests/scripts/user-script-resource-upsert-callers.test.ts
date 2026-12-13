import { describe, expect, it, vi } from 'vitest'
import { getDb } from '../../electron/db/connection'
import {
  listUserScriptResources,
  replaceUserScriptResources,
  upsertUserScriptResource,
} from '../../electron/db/repositories/userScriptRuntimeRepository'
import { persistUserScriptInstall } from '../../electron/scripts/UserScriptInstaller'
import {
  NOW,
  SOURCE_URL,
  prepared,
  scriptCode,
  installFixture,
} from './user-script-install-fixture'

const fixture = installFixture()

function seedScript(id: string): void {
  getDb()
    .prepare(
      `INSERT INTO user_scripts
      (id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at)
      VALUES (?,?,'resource-upsert-callers',?,'[]','',0,1)`,
    )
    .run(id, id, id)
}

function metadata(row: Record<string, unknown>) {
  return {
    content: row.content_blob === null ? null : Buffer.from(row.content_blob as Uint8Array),
    encoding: row.content_encoding,
    type: row.content_type,
    integrity: row.integrity,
    fetchedAt: row.fetched_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

describe('replaceUserScriptResources through upsertUserScriptResource', () => {
  it('stores prepared resources of both kinds with their exact bytes and metadata', () => {
    seedScript('script')
    const events = fixture.topics()
    replaceUserScriptResources('script', [
      prepared('helper.js', 0, {
        kind: 'require',
        content: new TextEncoder().encode('void 0'),
        contentEncoding: 'utf8',
        contentType: 'text/javascript',
        integrity: 'sha384-demo',
        fetchedAt: 99,
      }),
      prepared('logo.png', 1),
    ])
    const rows = fixture.stored()
    expect(
      rows.map((row) => [
        row.resource_kind,
        row.resource_key,
        row.declaration_order,
        row.script_id,
        typeof row.id,
      ]),
    ).toEqual([
      ['require', 'helper.js', 0, 'script', 'string'],
      ['resource', 'logo.png', 1, 'script', 'string'],
    ])
    expect(rows.map(metadata)).toEqual([
      {
        content: Buffer.from('void 0'),
        encoding: 'utf8',
        type: 'text/javascript',
        integrity: 'sha384-demo',
        fetchedAt: 99,
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        content: Buffer.from([0, 1, 255]),
        encoding: 'binary',
        type: 'application/octet-stream',
        integrity: null,
        fetchedAt: 18,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ])
    // An empty table gives the leading deletion nothing to notify about.
    expect(events).toEqual([
      { tables: ['scripts'], inTransaction: false, keys: ['helper.js'] },
      { tables: ['scripts'], inTransaction: false, keys: ['helper.js', 'logo.png'] },
    ])
  })

  // The replacement always deletes first, so every resource comes back as a fresh insert and
  // the update branch of the upsert is never reached through this caller.
  it('re-inserts every resource after the deletion, so ids and created_at follow the new write', () => {
    seedScript('script')
    replaceUserScriptResources('script', [prepared('a', 0), prepared('b', 1)])
    const first = fixture.stored()
    vi.mocked(Date.now).mockReturnValue(NOW + 5_000)
    const events = fixture.topics()
    replaceUserScriptResources('script', [
      prepared('b', 0, { content: new Uint8Array([9]) }),
      prepared('c', 1),
    ])
    const second = fixture.stored()
    expect(second.map((row) => row.resource_key)).toEqual(['b', 'c'])
    const firstIds = new Set(first.map((row) => row.id))
    expect(second.some((row) => firstIds.has(row.id))).toBe(false)
    expect(second.map((row) => [row.created_at, row.updated_at])).toEqual([
      [NOW + 5_000, NOW + 5_000],
      [NOW + 5_000, NOW + 5_000],
    ])
    expect(
      listUserScriptResources('script').map((row) => Array.from(row.content_blob ?? [])),
    ).toEqual([[9], [0, 1, 255]])
    expect(events).toEqual([
      { tables: ['scripts'], inTransaction: false, keys: [] },
      { tables: ['scripts'], inTransaction: false, keys: ['b'] },
      { tables: ['scripts'], inTransaction: false, keys: ['b', 'c'] },
    ])
  })

  it('updates a repeated identity in place when the public upsert is called directly', () => {
    seedScript('script')
    const created = upsertUserScriptResource({ scriptId: 'script', ...prepared('b', 1) })
    const updated = upsertUserScriptResource({
      scriptId: 'script',
      ...prepared('b', 3, { content: new Uint8Array([9]) }),
    })
    expect(updated).toBe(created)
    expect(fixture.stored()).toMatchObject([
      {
        id: created,
        resource_key: 'b',
        declaration_order: 3,
        content_blob: Buffer.from([9]),
        created_at: NOW,
        updated_at: NOW,
      },
    ])
  })

  it('stores NULL content and the native defaults for resources without optional fields', () => {
    seedScript('script')
    replaceUserScriptResources('script', [
      prepared('bare', 0, {
        content: undefined,
        contentType: undefined,
        integrity: undefined,
        fetchedAt: undefined,
      }),
      prepared('empty', 1, { content: new Uint8Array() }),
    ])
    expect(
      fixture
        .stored()
        .map((row) => [
          row.resource_key,
          row.content_blob,
          row.content_encoding,
          row.content_type,
          row.integrity,
          row.fetched_at,
        ]),
    ).toEqual([
      ['bare', null, 'binary', null, null, null],
      ['empty', Buffer.alloc(0), 'binary', 'application/octet-stream', null, 18],
    ])
  })

  it('stores the script ID and source URL exactly as given, padding included', () => {
    seedScript(' script ')
    replaceUserScriptResources(' script ', [
      prepared('a', 0, { sourceUrl: ' https://example.test/a ' }),
    ])
    expect(
      fixture.stored().map((row) => [row.script_id, row.resource_key, row.source_url]),
    ).toEqual([[' script ', 'a', ' https://example.test/a ']])
  })
})

describe('persistUserScriptInstall through upsertUserScriptResource', () => {
  it('create then update keeps the installed resources readable with identical bytes', async () => {
    const created = fixture.incoming(scriptCode())
    const id = await persistUserScriptInstall({
      decision: created,
      resources: [
        prepared('helper.js', 0, {
          kind: 'require',
          contentEncoding: 'utf8',
          contentType: 'text/javascript',
        }),
      ],
      scriptsDirectory: fixture.scriptsDirectory,
      sourceUrl: SOURCE_URL,
      now: new Date(7),
    })
    const next = fixture.incoming(scriptCode('2.0'))
    const events = fixture.topics()
    await persistUserScriptInstall({
      decision: next,
      resources: [
        prepared('logo.png', 0),
        prepared('data.bin', 1, { content: new Uint8Array([255, 0, 128, 7]) }),
      ],
      scriptsDirectory: fixture.scriptsDirectory,
      sourceFilePath: fixture.sourceFile(next.code),
      sourceUrl: SOURCE_URL,
      now: new Date(23),
    })
    expect(
      listUserScriptResources(id).map((row) => [
        row.resource_kind,
        row.resource_key,
        row.declaration_order,
        Array.from(row.content_blob ?? []),
      ]),
    ).toEqual([
      ['resource', 'logo.png', 0, [0, 0, 255]],
      ['resource', 'data.bin', 1, [255, 0, 128, 7]],
    ])
    // Delete, inserts and the update state are buffered into one post-commit topic.
    expect(events).toEqual([
      { tables: ['scripts'], inTransaction: false, keys: ['logo.png', 'data.bin'] },
    ])
    fixture.noTemporaryFiles()
  })
})
