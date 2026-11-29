import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const projection =
  'select "id", "problem_id", "title", "file_path", "note_type", "created_at", "updated_at", "content", "word_count", "deleted_at" from "notes"'
const list = `${projection} where "notes"."problem_id" = ? order by "notes"."updated_at" desc`
const observers = [
  ['tests/db/notes-file-path-reads.test.ts', 'statementKind'],
  ['tests/db/notes-delete-writes.test.ts', 'kindOf'],
  ['tests/electron/notes-file-path-storage.test.ts', 'statementKind'],
] as const

function loadClassifier(file: string, name: string): (query: string) => unknown {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(path.resolve(file), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  )
  const node = source.statements.find(
    (statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === name,
  )
  assert.ok(node, `Missing existing private observer ${file}:${name}`)
  const javascript = ts.transpileModule(`${node.getText(source)}\n${name}`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
  // Execute only the extracted pure classifier, never the containing test suite.
  const classify: unknown = vm.runInNewContext(javascript, Object.create(null), { timeout: 1000 })
  assert.ok(typeof classify === 'function')
  return (query) => Reflect.apply(classify, undefined, [query])
}

describe.each(observers)('protected notes read observer %s', (file, name) => {
  const classify = loadClassifier(file, name)

  it('retains old SELECT-star classification and recognizes the complete generated list', () => {
    expect(classify('SELECT * FROM notes WHERE problem_id = ? ORDER BY updated_at DESC')).toBe(
      'list',
    )
    expect(classify(list)).toBe('list')
    expect(classify(` \n${list.toUpperCase().replaceAll(' ', '\n  ')} \n`)).toBe('list')
  })

  it.each([
    'select "file_path" from "notes" where "notes"."id" = ?',
    `${projection} where "notes"."id" = ?`,
    `${projection} order by "notes"."updated_at" desc`,
    list.replace('"word_count", ', ''),
    list.replace('"id", "problem_id"', '"problem_id", "id"'),
    list.replace('"notes"."problem_id" = ?', '"notes"."id" = ?'),
    list.replace(' desc', ' asc'),
    list.replace(' order by "notes"."updated_at" desc', ''),
    `${list} limit 1`,
    `${list}, "notes"."id" asc`,
    list.replace('"notes"."problem_id" = ?', '"notes"."problem_id" is null'),
  ])('does not broaden list recognition to %s', (query) => {
    expect(classify(query)).not.toBe('list')
  })
})
