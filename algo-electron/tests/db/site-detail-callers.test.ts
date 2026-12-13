import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as connection from '../../electron/db/connection'
import { getSiteById, updateSite } from '../../electron/db/repositories/site/crud'
import {
  confirmImportSites,
  previewImportSites,
} from '../../electron/db/repositories/site/importExport'
import type { SiteConfigData } from '../../electron/db/repositories/site/types'
import { subscribeDataChanges, withDataChangeTransaction } from '../../electron/shared/dataEvents'
import type { DataChangedPayload } from '../../src/shared/types/data'
import { createSiteDetailOracle } from './site-detail-oracle'

const baseline = fs.readFileSync(path.resolve('drizzle/0000_baseline.sql'), 'utf8')
let db: Database.Database
let trace: string[]
let events: DataChangedPayload[]
let off: () => void

beforeEach(() => {
  db = new Database(':memory:')
  db.exec(baseline)
  trace = []
  events = []
  vi.spyOn(connection, 'getDb').mockImplementation(() => {
    trace.push('db')
    return db
  })
  vi.spyOn(Date, 'now').mockImplementation(() => {
    trace.push('clock')
    return 123456
  })
  off = subscribeDataChanges((payload) => {
    trace.push('event')
    events.push(payload)
  })
})

afterEach(() => {
  off()
  vi.restoreAllMocks()
  if (db.open) db.close()
})

function seed(id: string, builtin: number, domains = '["example.test"]') {
  db.prepare(
    `INSERT INTO site_configs
    (id,name,domains_json,home_url,enabled,is_builtin,created_at,updated_at,login_url_patterns_json)
    VALUES (?,?,?,?,1,?,0,0,?)`,
  ).run(id, `Stored ${id}`, domains, 'https://example.test', builtin, '["/login"]')
}

function incoming(id: string): SiteConfigData {
  return {
    id,
    name: `Incoming ${id}`,
    domains: ['incoming.test'],
    homeUrl: 'https://incoming.test',
    enabled: true,
    loginUrlPatterns: ['/enter'],
    isBuiltin: false,
  }
}

function storedRows() {
  return db.prepare('SELECT * FROM site_configs ORDER BY rowid').all()
}

type Fault = { at: 'detail-prepare' | 'detail-get' | 'write-prepare' | 'write-run'; error: unknown }

function observe(fault?: Fault) {
  const prepare = db.prepare.bind(db)
  const calls: { kind: string; query: string; args?: unknown[] }[] = []
  const spy = vi.spyOn(db, 'prepare').mockImplementation((query) => {
    const kind = /^select /i.test(query.trim()) ? 'detail' : 'write'
    trace.push(`${kind}-prepare`)
    const entry: (typeof calls)[number] = { kind, query }
    calls.push(entry)
    if (fault?.at === `${kind}-prepare`) throw fault.error
    const stmt = prepare(query)
    for (const method of ['get', 'run'] as const) {
      const step = stmt[method].bind(stmt)
      vi.spyOn(stmt, method).mockImplementation((...args: unknown[]) => {
        trace.push(`${kind}-${method}`)
        entry.args = args
        if (fault?.at === `${kind}-${method}`) throw fault.error
        return step(...args)
      })
    }
    return stmt
  })
  const parse = JSON.parse
  const json = vi.spyOn(JSON, 'parse').mockImplementation((text, reviver) => {
    trace.push('json')
    return parse(text, reviver)
  })
  return {
    calls,
    restore: () => {
      spy.mockRestore()
      json.mockRestore()
    },
  }
}

function result(operation: () => unknown) {
  try {
    return { value: operation() }
  } catch (error) {
    return { error }
  }
}

describe('site detail inside unchanged update orchestration', () => {
  it('keeps acquisition/clock/read/merge/write/event order and the exact UPDATE args', () => {
    seed('site', 0)
    const update: Partial<SiteConfigData> = {
      get name() {
        trace.push('merge:name')
        return 'Changed'
      },
      get domains() {
        trace.push('merge:domains')
        return ['changed.test']
      },
    }
    const tracking = observe()
    try {
      expect(updateSite('site', update)).toBe(true)
      expect(trace).toEqual([
        'db',
        'clock',
        'db',
        'detail-prepare',
        'detail-get',
        'json',
        'json',
        'merge:name',
        'merge:domains',
        'write-prepare',
        'write-run',
        'event',
      ])
      expect(tracking.calls).toHaveLength(2)
      expect(tracking.calls[0]?.args).toEqual(['site'])
      expect(tracking.calls[1]?.args).toEqual([
        'Changed',
        '["changed.test"]',
        'https://example.test',
        1,
        null,
        null,
        '["/login"]',
        null,
        null,
        null,
        null,
        123456,
        'site',
      ])
    } finally {
      tracking.restore()
    }
    const old = createSiteDetailOracle({ getDb: () => db }).getSiteById('site')
    expect(getSiteById('site')).toEqual(old)
    expect(events).toEqual([{ tables: ['sites'] }])
    expect(db.prepare('SELECT updated_at FROM site_configs WHERE id=?').get('site')).toEqual({
      updated_at: 123456,
    })
  })

  it('returns false for missing without evaluating update getters or preparing a write', () => {
    const tracking = observe()
    try {
      expect(
        updateSite('missing', {
          get name(): string {
            throw new Error('must not merge')
          },
        }),
      ).toBe(false)
      expect(trace).toEqual(['db', 'clock', 'db', 'detail-prepare', 'detail-get'])
      expect(tracking.calls).toHaveLength(1)
      expect(events).toEqual([])
    } finally {
      tracking.restore()
    }
  })

  it.each(['detail-prepare', 'detail-get', 'write-prepare', 'write-run'] as const)(
    'preserves %s sentinel and prevents later effects',
    (at) => {
      seed('site', 0)
      const before = storedRows()
      const sentinel = { fault: at }
      const tracking = observe({ at, error: sentinel })
      try {
        expect(
          result(() =>
            updateSite('site', {
              get name() {
                trace.push('merge:name')
                return 'Changed'
              },
            }),
          ).error,
        ).toBe(sentinel)
        expect(trace).not.toContain('event')
        if (at.startsWith('detail')) expect(trace).not.toContain('merge:name')
      } finally {
        tracking.restore()
      }
      expect(storedRows()).toEqual(before)
      expect(events).toEqual([])
    },
  )

  it('does not treat malformed stored JSON as missing or evaluate update getters', () => {
    seed('site', 0, '@malformed-domains')
    const before = storedRows()
    const tracking = observe()
    try {
      expect(() =>
        updateSite('site', {
          get name(): string {
            throw new Error('must not merge')
          },
        }),
      ).toThrow(SyntaxError)
      expect(trace).toEqual(['db', 'clock', 'db', 'detail-prepare', 'detail-get', 'json'])
      expect(tracking.calls).toHaveLength(1)
    } finally {
      tracking.restore()
    }
    expect(storedRows()).toEqual(before)
    expect(events).toEqual([])
  })

  it('keeps read after clock and before the caller-owned merge failure', () => {
    seed('site', 0)
    const sentinel = { merge: 'failed' }
    const tracking = observe()
    try {
      expect(
        result(() =>
          updateSite('site', {
            get name(): string {
              trace.push('merge')
              throw sentinel
            },
          }),
        ).error,
      ).toBe(sentinel)
      expect(trace).toEqual([
        'db',
        'clock',
        'db',
        'detail-prepare',
        'detail-get',
        'json',
        'json',
        'merge',
      ])
      expect(tracking.calls).toHaveLength(1)
    } finally {
      tracking.restore()
    }
    expect(events).toEqual([])
  })

  it('retains caller transaction visibility and discards buffered events on rollback', () => {
    seed('site', 0)
    const before = storedRows()
    const sentinel = new Error('outer rollback')
    expect(
      result(() =>
        withDataChangeTransaction(() =>
          db.transaction(() => {
            expect(updateSite('site', { name: 'Uncommitted' })).toBe(true)
            expect(getSiteById('site')?.name).toBe('Uncommitted')
            expect(events).toEqual([])
            throw sentinel
          })(),
        ),
      ).error,
    ).toBe(sentinel)
    expect(storedRows()).toEqual(before)
    expect(events).toEqual([])
  })
})

describe('site detail import security and error boundaries', () => {
  it.each([1, 2])('preserves version %s preview and stored existing rows', (version) => {
    seed('builtin', 1)
    seed('custom', 0)
    const before = storedRows()
    const preview = previewImportSites({
      version,
      sites: [incoming('builtin'), incoming('custom'), incoming('new')],
    })
    expect(preview.valid).toBe(true)
    assert.ok(preview.preview)
    expect(preview.preview.builtinSkipped.map((site) => site.id)).toEqual(['builtin'])
    expect(preview.preview.newSites.map((site) => site.id)).toEqual(['new'])
    expect(preview.preview.conflicts.map((site) => site.id)).toEqual(['custom'])
    expect(preview.preview.conflicts[0]?.existing).toEqual(
      createSiteDetailOracle({ getDb: () => db }).getSiteById('custom'),
    )
    expect(storedRows()).toEqual(before)
    expect(events).toEqual([])
    expect(Date.now).not.toHaveBeenCalled()
  })

  it('rechecks stored builtin status when confirmation bypasses preview', () => {
    seed('builtin', 1)
    const before = storedRows()
    const attacker = {
      ...incoming('builtin'),
      domains: ['evil.test'],
      homeUrl: 'https://evil.test',
      loginUrlPatterns: ['/steal'],
      isBuiltin: false,
    }
    const tracking = observe()
    try {
      expect(confirmImportSites([attacker], ['builtin'])).toEqual({ imported: 0, overwritten: 0 })
      expect(tracking.calls).toHaveLength(1)
      expect(trace).toEqual(['db', 'detail-prepare', 'detail-get', 'json', 'json'])
      expect(Date.now).not.toHaveBeenCalled()
    } finally {
      tracking.restore()
    }
    expect(storedRows()).toEqual(before)
    expect(events).toEqual([])
  })

  it('retains the separate stored guard read before update clock and second detail read', () => {
    seed('custom', 0)
    const tracking = observe()
    try {
      expect(confirmImportSites([incoming('custom')], ['custom'])).toEqual({
        imported: 0,
        overwritten: 1,
      })
      expect(trace).toEqual([
        'db',
        'detail-prepare',
        'detail-get',
        'json',
        'json',
        'db',
        'clock',
        'db',
        'detail-prepare',
        'detail-get',
        'json',
        'json',
        'write-prepare',
        'write-run',
        'event',
      ])
      expect(tracking.calls.map((call) => call.kind)).toEqual(['detail', 'detail', 'write'])
    } finally {
      tracking.restore()
    }
    expect(getSiteById('custom')?.domains).toEqual(['incoming.test'])
    expect(events).toEqual([{ tables: ['sites'] }])
  })

  it('does not trust an earlier custom preview after the row becomes builtin', () => {
    seed('custom', 0)
    const preview = previewImportSites({ version: 2, sites: [incoming('custom')] })
    expect(preview.preview?.conflicts).toHaveLength(1)
    db.prepare('UPDATE site_configs SET is_builtin=1 WHERE id=?').run('custom')
    const before = storedRows()
    expect(confirmImportSites([incoming('custom')], ['custom'])).toEqual({
      imported: 0,
      overwritten: 0,
    })
    expect(storedRows()).toEqual(before)
    expect(events).toEqual([])
  })

  it.each(['preview', 'confirm'] as const)(
    'propagates malformed detail in %s without writes or fallback',
    (mode) => {
      seed('custom', 0, '@malformed')
      const before = storedRows()
      const operation = () =>
        mode === 'preview'
          ? previewImportSites({ version: 2, sites: [incoming('custom')] })
          : confirmImportSites([incoming('custom')], ['custom'])
      expect(operation).toThrow(SyntaxError)
      expect(storedRows()).toEqual(before)
      expect(events).toEqual([])
      expect(Date.now).not.toHaveBeenCalled()
    },
  )

  it('propagates native guard-read failure before custom import updates', () => {
    seed('custom', 0)
    const before = storedRows()
    const sentinel = { native: 'guard failure' }
    const tracking = observe({ at: 'detail-get', error: sentinel })
    try {
      expect(result(() => confirmImportSites([incoming('custom')], ['custom'])).error).toBe(
        sentinel,
      )
      expect(trace).toEqual(['db', 'detail-prepare', 'detail-get'])
    } finally {
      tracking.restore()
    }
    expect(storedRows()).toEqual(before)
    expect(events).toEqual([])
  })
})
