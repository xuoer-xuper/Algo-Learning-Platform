import { describe, expect, expectTypeOf, it } from 'vitest'
import {
  isUserScriptId,
  userScriptIdReason,
  userScriptListKey,
} from '../../src/shared/user-script-id'
import {
  deleteInput,
  getCodeInput,
  openEditorInput,
  saveInput,
  toggleInput,
} from '../../src/shared/types/ipc/scripts'
import type { UserScriptRecord } from '../../src/shared/types/scripts'
import type { UserScriptManagerData } from '../../src/features/scripts/scriptsApi'

describe('user script IPC action IDs', () => {
  it('matches all five unchanged schemas, preserving code points and non-whitespace semantics', () => {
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
      ' ',
      '\t\n',
      '\u00a0',
      'null',
      ' leading',
      'trailing ',
      ' a ',
      'x:/?=&#%',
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
      for (const schema of [getCodeInput[0], openEditorInput[0], deleteInput[0]])
        expect(isUserScriptId(value)).toBe(schema.safeParse(value).success)
      expect(isUserScriptId(value)).toBe(
        toggleInput[0].safeParse({ id: value, enabled: true }).success,
      )
      expect(isUserScriptId(value)).toBe(
        saveInput[0].safeParse({ id: value, data: { name: 'Name', site_ids_json: '[]' } }).success,
      )
    }
    const astral = '\u{1f600}'.repeat(200)
    expect(astral.length).toBe(400)
    expect(isUserScriptId(astral)).toBe(true)
    expect(isUserScriptId('  x  ')).toBe(true)
    expect(isUserScriptId('\t\n')).toBe(false)
  })

  it('separates repeated anonymous positions from literal and key-shaped IDs', () => {
    const ids = [
      null,
      null,
      '',
      'null',
      'anonymous-user-script',
      '["anonymous-user-script",0]',
      'user-script-id',
      ' ',
    ] as const
    expect(new Set(ids.map(userScriptListKey)).size).toBe(ids.length)
    expect(userScriptListKey(null, 0)).not.toBe(userScriptListKey(null, 1))
    for (const id of ids.filter((value) => value !== null))
      expect(userScriptListKey(id, 0)).toBe(userScriptListKey(id, 42))
    expect(userScriptIdReason(null)).toContain('当前不会执行或检查更新')
    expect(userScriptIdReason('')).not.toContain('不会执行')
  })

  it('propagates nullable reads while keeping API operation parameters string-only', () => {
    expectTypeOf<UserScriptRecord['id']>().toEqualTypeOf<string | null>()
    expectTypeOf<UserScriptManagerData['scripts'][number]['id']>().toEqualTypeOf<string | null>()
    expectTypeOf<Parameters<typeof window.api.scripts.getCode>>().toEqualTypeOf<[id: string]>()
    expectTypeOf<Parameters<typeof window.api.scripts.delete>>().toEqualTypeOf<[id: string]>()
    expectTypeOf<Parameters<typeof window.api.scripts.openEditor>>().toEqualTypeOf<[id: string]>()
  })
})
