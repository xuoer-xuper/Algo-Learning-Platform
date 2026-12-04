import { describe, expect, expectTypeOf, it } from 'vitest'
import { isSiteId, siteListKey } from '../../src/shared/site-id'
import { deleteInput, getByIdInput, toggleInput } from '../../src/shared/types/ipc/sites'
import { getDomainSummaryInput, getSiteSummaryInput } from '../../src/shared/types/ipc/cookies'
import type { loadSites } from '../../src/features/settings/settingsApi'
import type { UserScriptManagerData } from '../../src/features/scripts/scriptsApi'
import type { SiteConfigReadRecord } from '../../src/shared/types/sites'

describe('site list action IDs', () => {
  it('matches the unchanged sites and cookies schemas without trimming or route restrictions', () => {
    const values: unknown[] = [
      null,
      undefined,
      false,
      0,
      1n,
      {},
      [],
      ['id'],
      new String('id'),
      Symbol('id'),
      '',
      'null',
      ' ',
      ' leading',
      'trailing ',
      '\t\n',
      'a:/?=&#%b',
      'x'.repeat(200),
      'x'.repeat(201),
      '\u{1f600}'.repeat(200),
      '\u{1f600}'.repeat(201),
      'x'.repeat(199) + '\u{1f600}',
      'x'.repeat(200) + '\u{1f600}',
      '\ud800'.repeat(200),
      '\ud800'.repeat(201),
      '\udfff'.repeat(200),
      '\udfff'.repeat(201),
      '\udfff\ud800' + 'x'.repeat(198),
      '\udfff\ud800' + 'x'.repeat(199),
      '\u{1f600}'.repeat(199) + '\ud800',
      '\u{1f600}'.repeat(200) + '\ud800',
      'a\u0301'.repeat(100),
      'a\u0301'.repeat(101),
      'x'.repeat(1_000_000),
      ...Array.from({ length: 128 }, (_, index) => `a${String.fromCodePoint(index)}b`),
    ]
    for (const value of values) {
      for (const schema of [getByIdInput[0], deleteInput[0], getSiteSummaryInput[0]]) {
        expect(isSiteId(value)).toBe(schema.safeParse(value).success)
      }
      expect(isSiteId(value)).toBe(toggleInput[0].safeParse({ id: value, enabled: true }).success)
      expect(isSiteId(value)).toBe(
        getDomainSummaryInput[0].safeParse({ siteId: value, domain: 'example.test' }).success,
      )
    }
  })

  it('distinguishes anonymous positions from literal and key-shaped string IDs', () => {
    const ids = [
      null,
      null,
      '',
      'null',
      'anonymous-site',
      '["anonymous-site",0]',
      'site-id',
      ' ',
    ] as const
    const keys = ids.map(siteListKey)
    expect(new Set(keys).size).toBe(ids.length)
    expect(siteListKey(null, 0)).not.toBe(siteListKey(null, 1))
    for (const id of ids.filter((value) => value !== null)) {
      expect(siteListKey(id, 0)).toBe(siteListKey(id, 42))
    }
  })

  it('keeps nullable list IDs through both frontend APIs', () => {
    expectTypeOf<ReturnType<typeof loadSites>>().toEqualTypeOf<Promise<SiteConfigReadRecord[]>>()
    expectTypeOf<UserScriptManagerData['sites'][number]['id']>().toEqualTypeOf<string | null>()
    expectTypeOf<Parameters<typeof window.api.sites.delete>>().toEqualTypeOf<[id: string]>()
    expectTypeOf<Parameters<typeof window.api.cookies.getSiteSummary>>().toEqualTypeOf<
      [siteId: string]
    >()
  })
})
