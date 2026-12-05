import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import Database from 'better-sqlite3'
import { sql } from 'drizzle-orm'
import { closeDb, getDb, initDbAtPath } from '../../electron/db/connection'
import {
  createScript,
  runUserScriptTransaction,
} from '../../electron/db/repositories/userScript/mutations'
import { prepareCreateUserScriptInsert } from '../../electron/db/repositories/userScript/create'
import { emitDataChanged, subscribeDataChanges } from '../../electron/shared/dataEvents'
import { nowMillis } from '../../electron/shared/time'
import { createDrizzleClient } from '../../src/main/db/client'
import { userScripts } from '../../src/main/db/schema'
import {
  createOldUserScriptService,
  oldPrepareCreateUserScriptInsert,
  type OriginalCreateUserScriptValues,
} from './user-script-create-oracle'
import { insert, RAW_KEYS, snapshot } from './user-script-list-fixture'

const ROOT = path.resolve('tmp', 'user-script-create-native')
const NOW = 1768443630123
const CHILDREN = [
  'user_script_values',
  'user_script_resources',
  'user_script_host_permissions',
  'user_script_update_state',
] as const
type RawValues = Record<keyof OriginalCreateUserScriptValues, unknown>
type Outcome = { ok: true; value: unknown } | { ok: false; error: unknown }
type Scenario = {
  db: Database.Database
  file: string
  create: typeof createScript
  prepare: typeof prepareCreateUserScriptInsert
  observer: ReturnType<typeof observe>
  trace: string[]
  events: unknown[]
}
let run: string
let template: string
let ordinal = 0
const handles = new Set<Database.Database>()

function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}

function contained(name: string): string {
  const file = path.resolve(run, name)
  assert.equal(path.dirname(file), run)
  noLinks(file)
  assert.equal(fs.realpathSync.native(path.dirname(file)), run)
  return file
}

function fixture() {
  closeDb()
  const file = contained(`${++ordinal}.sqlite`)
  fs.copyFileSync(template, file, fs.constants.COPYFILE_EXCL)
  assert.equal(fs.realpathSync.native(file), file)
  const db = initDbAtPath(file)
  handles.add(db)
  assert.equal(getDb(), db)
  return { db, file }
}

function values(patch: Partial<RawValues> = {}): RawValues {
  return {
    id: 'script',
    name: 'Display',
    namespace: 'canonical',
    identityName: 'Identity',
    description: 'Description',
    version: '1.0',
    matchUrlsJson: 'unparsed match',
    includeRulesJson: '["include"]',
    excludeRulesJson: '["exclude"]',
    excludeMatchRulesJson: '["exclude-match"]',
    grantJson: '["GM_getValue"]',
    connectJson: '["example.invalid"]',
    noframes: 0,
    runAt: 'document-end',
    updateUrl: 'https://example.invalid/update',
    downloadUrl: 'https://example.invalid/download',
    lastInstallUrl: 'https://example.invalid/install',
    antifeatureJson: '["ad"]',
    iconUrl: 'https://example.invalid/icon',
    code: '/* synthetic */',
    filePath: '/synthetic/file.js',
    siteIdsJson: 'unparsed site ids',
    enabled: 1,
    autoUpdateEnabled: 1,
    now: NOW,
    ...patch,
  }
}

function draft(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: 'Display',
    description: null,
    version: null,
    match_urls_json: 'unparsed match',
    code: '/* synthetic */',
    file_path: '',
    site_ids_json: '',
    enabled: true,
    ...patch,
  }
}

function vector(input: RawValues): unknown[] {
  return [
    input.id,
    input.name,
    input.namespace,
    input.identityName,
    input.description,
    input.version,
    input.matchUrlsJson,
    input.includeRulesJson,
    input.excludeRulesJson,
    input.excludeMatchRulesJson,
    input.grantJson,
    input.connectJson,
    input.noframes,
    input.runAt,
    input.updateUrl,
    input.downloadUrl,
    input.lastInstallUrl,
    input.antifeatureJson,
    input.iconUrl,
    input.code,
    input.filePath,
    input.siteIdsJson,
    input.enabled,
    input.autoUpdateEnabled,
    input.now,
    input.now,
  ]
}

function attempt(operation: () => unknown): Outcome {
  try {
    return { ok: true, value: operation() }
  } catch (error) {
    if (error instanceof assert.AssertionError) throw error
    return { ok: false, error }
  }
}

function comparable(result: Outcome) {
  if (result.ok) return result
  const error = result.error
  return {
    ok: false,
    error:
      error instanceof Error
        ? {
            name: error.name,
            constructor: error.constructor.name,
            message: error.message,
            code: 'code' in error ? error.code : undefined,
          }
        : { primitive: error },
  }
}

function expectCode(result: Outcome, code: string): void {
  assert.equal(result.ok, false)
  if (!result.ok) {
    assert.ok(result.error instanceof Error && 'code' in result.error)
    assert.equal(result.error.code, code)
  }
}

function observe(db: Database.Database, trace: string[]) {
  const descriptor = Object.getOwnPropertyDescriptor(db, 'prepare')
  const bindings: unknown[][] = [],
    results: Database.RunResult[] = []
  const failures: unknown[] = []
  const options: {
    transform?: (value: Database.RunResult) => unknown
    beforePrepare?: () => void
  } = {}
  db.prepare = new Proxy(db.prepare, {
    apply(target, receiver, args: unknown[]) {
      const query = String(args[0])
      if (!/^\s*(?:insert into user_scripts|with ["`]?user_script_create_values)/i.test(query))
        return Reflect.apply(target, receiver, args)
      trace.push('prepare')
      options.beforePrepare?.()
      const statement: Database.Statement = Reflect.apply(target, receiver, args)
      statement.run = new Proxy(statement.run, {
        apply(nativeRun, nativeReceiver, args: unknown[]) {
          trace.push('run')
          bindings.push(args)
          try {
            const result: Database.RunResult = Reflect.apply(nativeRun, nativeReceiver, args)
            results.push(result)
            return options.transform ? options.transform(result) : result
          } catch (error) {
            failures.push(error)
            throw error
          }
        },
      })
      return statement
    },
  })
  return {
    bindings,
    results,
    failures,
    options,
    restore() {
      if (descriptor) Object.defineProperty(db, 'prepare', descriptor)
      else Reflect.deleteProperty(db, 'prepare')
    },
  }
}

function paired(
  operation: (context: Scenario) => unknown,
  options: {
    setup?: (db: Database.Database) => void
    ids?: readonly string[]
    safeIntegers?: boolean
    readonly?: boolean
  } = {},
) {
  const observations = []
  for (const original of [true, false]) {
    const created = fixture()
    let db = created.db
    const trace: string[] = [],
      events: unknown[] = []
    const oldNow = Date.now,
      oldUuid = crypto.randomUUID
    let off = () => {},
      restore = () => {},
      idIndex = 0
    try {
      options.setup?.(db)
      if (options.readonly) {
        closeDb()
        db = new Database(created.file, { readonly: true, fileMustExist: true })
        handles.add(db)
        db.pragma('foreign_keys=ON')
      }
      if (options.safeIntegers) db.defaultSafeIntegers(true)
      const beforeState = snapshot(db)
      Date.now = new Proxy(oldNow, {
        apply() {
          trace.push('clock')
          return NOW
        },
      })
      crypto.randomUUID = new Proxy(oldUuid, {
        apply() {
          trace.push('uuid')
          return options.ids?.[idIndex++] ?? 'script'
        },
      })
      off = subscribeDataChanges((event) => {
        trace.push('event')
        events.push({ ...event, inTransaction: db.inTransaction })
      })
      const observer = observe(db, trace)
      restore = observer.restore
      const returned = operation({
        db,
        file: created.file,
        create: original
          ? createOldUserScriptService({ getDb, crypto, nowMillis, emitDataChanged })
          : createScript,
        prepare: original ? oldPrepareCreateUserScriptInsert : prepareCreateUserScriptInsert,
        trace,
        events,
        observer,
      })
      restore()
      const afterState = db.open ? snapshot(db) : 'closed'
      if (options.readonly) assert.deepEqual(afterState, beforeState)
      observations.push({
        returned,
        trace,
        events,
        bindings: observer.bindings,
        descriptors: observer.results.map((result) => Object.getOwnPropertyDescriptors(result)),
        afterState,
      })
    } finally {
      restore()
      off()
      Date.now = oldNow
      crypto.randomUUID = oldUuid
      closeDb()
      if (db.open) db.close()
    }
  }
  assert.deepEqual(observations[1], observations[0])
  return observations[1]
}

function rawRun(context: Scenario, input: RawValues): Outcome {
  const { db, prepare, observer } = context
  const result = attempt(() => {
    const prepared = prepare(db)
    return Reflect.apply(prepared.run, prepared, [input])
  })
  const actual = observer.bindings.at(-1)
  assert.ok(actual)
  assert.equal(actual.length, 26)
  vector(input).forEach((value, index) =>
    assert.ok(Object.is(actual[index], value), `argument ${index}`),
  )
  if (result.ok) assert.equal(result.value, observer.results.at(-1))
  else assert.equal(result.error, observer.failures.at(-1))
  return result
}

function row(db: Database.Database): Record<string, unknown> | undefined {
  return db.prepare<[], Record<string, unknown>>('SELECT * FROM user_scripts ORDER BY rowid').get()
}

function count(db: Database.Database, table = 'user_scripts'): unknown {
  return db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get()
}

function children(db: Database.Database): unknown[] {
  return CHILDREN.map((table) => count(db, table))
}

function seedChildren(db: Database.Database): void {
  db.exec(
    "INSERT INTO user_script_values VALUES ('v','script','key','1',0,1); INSERT INTO user_script_resources(id,script_id,resource_kind,resource_key,declaration_order,source_url,content_blob,created_at,updated_at) VALUES ('r','script','resource','asset',0,'https://example.test/asset',X'00FF',0,1); INSERT INTO user_script_host_permissions(id,script_id,host_pattern,granted_at) VALUES ('h','script','example.test',0); INSERT INTO user_script_update_state(script_id,updated_at) VALUES ('script',0)",
  )
}

before(() => {
  assert.ok(process.versions.electron, 'Requires installed Electron/native SQLite ABI')
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(path.basename(process.cwd()), 'algo-electron')
  noLinks(ROOT)
  fs.mkdirSync(ROOT, { recursive: true })
  run = fs.mkdtempSync(path.join(ROOT, 'case-'))
  noLinks(run)
  assert.equal(fs.realpathSync.native(run), run)
  assert.equal(path.dirname(run), fs.realpathSync.native(ROOT))
  template = contained('template.sqlite')
  const db = initDbAtPath(template)
  handles.add(db)
  try {
    db.exec('CREATE TABLE proof_audit(sequence INTEGER PRIMARY KEY, kind TEXT, target TEXT)')
    console.log(
      JSON.stringify({
        run,
        electron: process.versions.electron,
        node: process.versions.node,
        modules: process.versions.modules,
        sqlite: db.prepare('SELECT sqlite_version()').pluck().get(),
      }),
    )
    db.pragma('wal_checkpoint(TRUNCATE)')
  } finally {
    closeDb()
  }
})

after(() => {
  closeDb()
  for (const db of handles) if (db.open) db.close()
  assert.equal([...handles].filter((db) => db.open).length, 0)
  console.log(
    `[EVIDENCE] Native script-create fresh fixtures retained: ${run}; ${handles.size} handles closed`,
  )
})

test('native helper preserves all 27 values/storage classes, 26 raw references and native result descriptors', () => {
  for (const safeIntegers of [false, true])
    paired(
      (context) => {
        const result = rawRun(context, values())
        assert.equal(result.ok, true)
        const stored = row(context.db)
        assert.ok(stored)
        assert.deepEqual(Object.keys(stored), [...RAW_KEYS])
        assert.deepEqual(stored, {
          id: 'script',
          name: 'Display',
          description: 'Description',
          version: '1.0',
          match_urls_json: 'unparsed match',
          code: '/* synthetic */',
          enabled: safeIntegers ? 1n : 1,
          created_at: safeIntegers ? BigInt(NOW) : NOW,
          updated_at: safeIntegers ? BigInt(NOW) : NOW,
          file_path: '/synthetic/file.js',
          site_ids_json: 'unparsed site ids',
          deleted_at: null,
          namespace: 'canonical',
          identity_name: 'Identity',
          auto_update_enabled: safeIntegers ? 1n : 1,
          include_rules_json: '["include"]',
          exclude_rules_json: '["exclude"]',
          exclude_match_rules_json: '["exclude-match"]',
          grant_json: '["GM_getValue"]',
          connect_json: '["example.invalid"]',
          noframes: safeIntegers ? 0n : 0,
          run_at: 'document-end',
          update_url: 'https://example.invalid/update',
          download_url: 'https://example.invalid/download',
          last_install_url: 'https://example.invalid/install',
          antifeature_json: '["ad"]',
          icon_url: 'https://example.invalid/icon',
        })
        const kinds = context.db
          .prepare(`SELECT ${RAW_KEYS.map((key) => `typeof(${key})`).join(',')} FROM user_scripts`)
          .raw()
          .get()
        assert.deepEqual(
          kinds,
          RAW_KEYS.map((key) =>
            key === 'deleted_at'
              ? 'null'
              : ['enabled', 'created_at', 'updated_at', 'auto_update_enabled', 'noframes'].includes(
                    key,
                  )
                ? 'integer'
                : 'text',
          ),
        )
        assert.equal(context.observer.results[0].changes, 1)
        assert.equal(
          typeof context.observer.results[0].lastInsertRowid,
          safeIntegers ? 'bigint' : 'number',
        )
        assert.equal(Object.getPrototypeOf(context.observer.results[0]), Object.prototype)
        assert.deepEqual(context.events, [])
        return comparable(result)
      },
      { safeIntegers },
    )
})

test('native service defaults and namespace overrides keep identity, timestamps and unconditional event', () => {
  for (const namespace of [undefined, null, '', 'local:copy', 'Local:copy', 'canonical'])
    for (const override of [undefined, false, true])
      paired((context) => {
        const result = Reflect.apply(context.create, undefined, [
          draft({ namespace, auto_update_enabled: override }),
        ])
        assert.equal(result, 'script')
        const stored = row(context.db)
        assert.ok(stored)
        assert.equal(stored.namespace, namespace === undefined ? 'local:script' : namespace)
        assert.equal(stored.identity_name, 'Display')
        assert.equal(
          stored.auto_update_enabled,
          (override ?? !(namespace === undefined || namespace?.startsWith('local:'))) ? 1 : 0,
        )
        assert.equal(stored.created_at, NOW)
        assert.equal(stored.updated_at, NOW)
        assert.equal(stored.file_path, null)
        assert.equal(stored.site_ids_json, null)
        assert.equal(stored.run_at, 'document-idle')
        assert.equal(stored.noframes, 0)
        for (const field of [
          'include_rules_json',
          'exclude_rules_json',
          'exclude_match_rules_json',
          'grant_json',
          'connect_json',
          'antifeature_json',
        ])
          assert.equal(stored[field], '[]')
        for (const field of [
          'update_url',
          'download_url',
          'last_install_url',
          'icon_url',
          'deleted_at',
        ])
          assert.equal(stored[field], null)
        assert.deepEqual(context.trace, ['uuid', 'clock', 'prepare', 'run', 'event'])
        assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
        return result
      })
})

test('native representative scalar/container bindings and first-invalid priority match the original', () => {
  for (const patch of [
    { namespace: undefined },
    { id: null },
    { id: '' },
    { id: "quote'_%中文😀\0\ud800" },
    { id: Buffer.from('binary') },
    { id: 17 },
    { now: 1.25 },
    { now: 9223372036854775807n },
    { now: Number.POSITIVE_INFINITY },
    { now: Number.NaN },
    { description: ['one'] },
    { description: { unexpected: true } },
    { description: Symbol('first-invalid'), code: false },
    { namespace: [], description: ['desc', 'fill'] },
    { noframes: [0, 'document-start'], updateUrl: [] },
  ])
    paired((context) => comparable(rawRun(context, values(patch))))
})

test('native NOT NULL/CHECK and duplicate conflicts preserve rows and all four child kinds', () => {
  for (const [patch, code] of [
    [{ code: null }, 'SQLITE_CONSTRAINT_NOTNULL'],
    [{ includeRulesJson: '{}' }, 'SQLITE_CONSTRAINT_CHECK'],
    [{ autoUpdateEnabled: 2 }, 'SQLITE_CONSTRAINT_CHECK'],
    [{ code: null, includeRulesJson: '{}' }, 'SQLITE_CONSTRAINT_NOTNULL'],
  ] as const)
    paired((context) => {
      const result = rawRun(context, values(patch))
      expectCode(result, code)
      assert.equal(count(context.db), 0)
      return comparable(result)
    })
  for (const conflict of ['primary', 'canonical', 'legacy'])
    paired(
      (context) => {
        const before = snapshot(context.db)
        const result = rawRun(
          context,
          values({
            id: conflict === 'primary' ? 'script' : 'new',
            namespace:
              conflict === 'primary' ? 'different' : conflict === 'legacy' ? null : 'canonical',
            identityName: conflict === 'primary' ? 'Different' : 'Identity',
          }),
        )
        expectCode(
          result,
          conflict === 'primary' ? 'SQLITE_CONSTRAINT_PRIMARYKEY' : 'SQLITE_CONSTRAINT_UNIQUE',
        )
        assert.deepEqual(children(context.db), [1, 1, 1, 1])
        assert.deepEqual(snapshot(context.db).rows, before.rows)
        return comparable(result)
      },
      {
        setup(db) {
          insert(db, { namespace: conflict === 'legacy' ? null : 'canonical' })
          seedChildren(db)
        },
      },
    )
  paired(
    (context) => {
      const result = rawRun(context, values({ id: 'new' }))
      assert.equal(result.ok, true)
      assert.equal(count(context.db), 2)
      return comparable(result)
    },
    {
      setup: (db) => {
        insert(db, { namespace: 'canonical', deleted_at: 0 })
      },
    },
  )
})

test('native IGNORE/FAIL/ABORT preserve distinct trigger effects and success-only service event', () => {
  for (const mode of ['IGNORE', 'FAIL', 'ABORT'])
    paired(
      (context) => {
        const result = attempt(() => Reflect.apply(context.create, undefined, [draft()]))
        assert.equal(count(context.db), 0)
        assert.equal(count(context.db, 'proof_audit'), mode === 'ABORT' ? 0 : 1)
        assert.deepEqual(
          context.events,
          mode === 'IGNORE' ? [{ tables: ['scripts'], inTransaction: false }] : [],
        )
        if (mode === 'IGNORE') {
          assert.deepEqual(result, { ok: true, value: 'script' })
          assert.equal(context.observer.results[0].changes, 0)
        } else expectCode(result, 'SQLITE_CONSTRAINT_TRIGGER')
        return comparable(result)
      },
      {
        setup: (db) =>
          db.exec(
            `CREATE TRIGGER proof_refuse BEFORE INSERT ON user_scripts BEGIN INSERT INTO proof_audit(kind,target) VALUES ('before',NEW.id); SELECT RAISE(${mode}${mode === 'IGNORE' ? '' : ", 'create refused'"}); END`,
          ),
      },
    )
})

test('native BEFORE/AFTER audit, AFTER mutation/deletion and trigger-owned replacement retain original effects', () => {
  paired(
    (context) => {
      assert.equal(Reflect.apply(context.create, undefined, [draft()]), 'script')
      assert.deepEqual(
        context.db.prepare('SELECT kind,target FROM proof_audit ORDER BY sequence').all(),
        [
          { kind: 'before', target: 'script' },
          { kind: 'after', target: 'script' },
        ],
      )
    },
    {
      setup: (db) =>
        db.exec(
          "CREATE TRIGGER proof_before BEFORE INSERT ON user_scripts BEGIN INSERT INTO proof_audit(kind,target) VALUES ('before',NEW.id); END; CREATE TRIGGER proof_after AFTER INSERT ON user_scripts BEGIN INSERT INTO proof_audit(kind,target) VALUES ('after',NEW.id); END",
        ),
    },
  )
  for (const mode of ['modify', 'delete'])
    paired(
      (context) => {
        assert.equal(Reflect.apply(context.create, undefined, [draft()]), 'script')
        assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
        if (mode === 'modify') assert.equal(row(context.db)?.name, 'changed by trigger')
        else assert.equal(count(context.db), 0)
      },
      {
        setup: (db) =>
          db.exec(
            `CREATE TRIGGER proof_after AFTER INSERT ON user_scripts BEGIN ${mode === 'modify' ? "UPDATE user_scripts SET name='changed by trigger' WHERE id=NEW.id" : 'DELETE FROM user_scripts WHERE id=NEW.id'}; END`,
          ),
      },
    )
  paired(
    (context) => {
      const result = rawRun(context, values({ id: 'new' }))
      assert.equal(result.ok, true)
      assert.deepEqual(children(context.db), [0, 0, 0, 0])
      assert.equal(row(context.db)?.id, 'new')
      return comparable(result)
    },
    {
      setup(db) {
        insert(db, { namespace: 'canonical' })
        seedChildren(db)
        db.exec(
          "CREATE TRIGGER proof_replace BEFORE INSERT ON user_scripts WHEN NEW.id='new' BEGIN INSERT OR REPLACE INTO user_scripts(id,name,namespace,identity_name,match_urls_json,code,created_at,updated_at) VALUES ('replacement','trigger','canonical','Identity','[]','trigger',0,1); DELETE FROM user_scripts WHERE id='replacement'; END",
        )
      },
    },
  )
})

test('native getter stages stay eager, late getter beats invalid binding, ignored results remain unobserved', () => {
  paired((context) => {
    let namespaceReads = 0,
      nameReads = 0
    const input = draft({ identity_name: undefined })
    Object.defineProperty(input, 'namespace', {
      get() {
        context.trace.push(`namespace:${++namespaceReads}`)
        return namespaceReads === 1 ? 'first' : undefined
      },
    })
    Object.defineProperty(input, 'name', {
      get() {
        context.trace.push(`name:${++nameReads}`)
        return nameReads === 1 ? 'IdentityEarly' : 'DisplayLate'
      },
    })
    const result = Reflect.apply(context.create, undefined, [input])
    assert.equal(result, 'script')
    assert.equal(namespaceReads, 2)
    assert.equal(nameReads, 2)
    assert.equal(row(context.db)?.namespace, null)
    assert.equal(row(context.db)?.identity_name, 'IdentityEarly')
    assert.equal(row(context.db)?.name, 'DisplayLate')
    assert.ok(context.trace.indexOf('name:1') < context.trace.indexOf('prepare'))
    assert.ok(context.trace.indexOf('name:2') > context.trace.indexOf('prepare'))
  })
  paired((context) => {
    const sentinel = new Error('late code getter')
    const input = draft({ description: Symbol('bad bind') })
    Object.defineProperty(input, 'code', {
      get() {
        throw sentinel
      },
    })
    const result = attempt(() => Reflect.apply(context.create, undefined, [input]))
    assert.ok(!result.ok)
    assert.equal(result.error, sentinel)
    assert.deepEqual(context.trace, ['uuid', 'clock', 'prepare'])
    assert.equal(count(context.db), 0)
    return comparable(result)
  })
  for (const replacement of [
    undefined,
    new Proxy(
      {},
      {
        get() {
          throw new Error('result observed')
        },
      },
    ),
  ])
    paired((context) => {
      context.observer.options.transform = () => replacement
      const input = draft()
      const off = subscribeDataChanges(() => {
        for (const key of Object.keys(input))
          Object.defineProperty(input, key, {
            get() {
              throw new Error('post-event input read')
            },
          })
      })
      try {
        assert.equal(Reflect.apply(context.create, undefined, [input]), 'script')
      } finally {
        off()
      }
      assert.equal(count(context.db), 1)
    })
})

test('native actual COMMIT failure follows a completed callback and discards rows and topics', () => {
  paired(
    (context) => {
      const marks: unknown[] = []
      const result = attempt(() =>
        runUserScriptTransaction(() => {
          const id = Reflect.apply(context.create, undefined, [draft()])
          marks.push({
            id,
            callbackFinished: true,
            inTransaction: context.db.inTransaction,
            rows: count(context.db),
          })
          return id
        }),
      )
      assert.deepEqual(marks, [
        { id: 'script', callbackFinished: true, inTransaction: true, rows: 1 },
      ])
      expectCode(result, 'SQLITE_CONSTRAINT_FOREIGNKEY')
      assert.equal(count(context.db), 0)
      assert.equal(context.db.inTransaction, false)
      assert.deepEqual(context.events, [])
      return comparable(result)
    },
    {
      setup: (db) =>
        db.exec(
          "CREATE TABLE proof_parent(id TEXT PRIMARY KEY); CREATE TABLE proof_deferred(id TEXT REFERENCES proof_parent(id) DEFERRABLE INITIALLY DEFERRED); CREATE TRIGGER proof_fk AFTER INSERT ON user_scripts BEGIN INSERT INTO proof_deferred VALUES ('missing'); END",
        ),
    },
  )
})

test('native outer/nested transaction success and failures retain commit-only topics without dedup masking', () => {
  paired(
    (context) => {
      runUserScriptTransaction(() => {
        Reflect.apply(context.create, undefined, [draft()])
        runUserScriptTransaction(() => Reflect.apply(context.create, undefined, [draft()]))
        assert.deepEqual(context.events, [])
      })
      assert.equal(count(context.db), 2)
      assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
    },
    { ids: ['one', 'two'] },
  )
  for (const nested of [false, true])
    paired((context) => {
      const fail = () => {
        Reflect.apply(context.create, undefined, [draft()])
        throw new Error('rollback')
      }
      const result = attempt(() =>
        runUserScriptTransaction(() => {
          if (!nested) return fail()
          const caught = attempt(() => runUserScriptTransaction(fail))
          assert.equal(caught.ok, false)
          assert.equal(count(context.db), 0)
          return 'outer read-only commit'
        }),
      )
      assert.equal(result.ok, nested)
      assert.equal(count(context.db), 0)
      assert.deepEqual(context.events, [])
      return comparable(result)
    })
})

test('native partial autocommit, guarded listeners and synchronous reentrancy preserve committed effects', () => {
  paired(
    (context) => {
      Reflect.apply(context.create, undefined, [draft()])
      const result = attempt(() =>
        Reflect.apply(context.create, undefined, [draft({ code: null })]),
      )
      expectCode(result, 'SQLITE_CONSTRAINT_NOTNULL')
      assert.equal(count(context.db), 1)
      assert.deepEqual(context.events, [{ tables: ['scripts'], inTransaction: false }])
      return comparable(result)
    },
    { ids: ['one', 'two'] },
  )
  paired(
    (context) => {
      let entered = false
      const marks: unknown[] = []
      const throwing = subscribeDataChanges(() => {
        throw new Error('guarded subscriber')
      })
      const reentrant = subscribeDataChanges(() => {
        if (entered) return
        entered = true
        marks.push(count(context.db), Reflect.apply(context.create, undefined, [draft()]))
      })
      try {
        assert.equal(Reflect.apply(context.create, undefined, [draft()]), 'one')
      } finally {
        reentrant()
        throwing()
      }
      assert.deepEqual(marks, [1, 'two'])
      assert.equal(count(context.db), 2)
      assert.equal(context.events.length, 2)
    },
    { ids: ['one', 'two'] },
  )
})

test('native query_only and real readonly handles reject writes with unchanged storage', () => {
  for (const readonly of [false, true])
    paired(
      (context) => {
        const result = rawRun(context, values())
        expectCode(result, 'SQLITE_READONLY')
        assert.equal(count(context.db), 0)
        return comparable(result)
      },
      readonly ? { readonly } : { setup: (db) => db.pragma('query_only=ON') },
    )
})

test('native closed prepared and replaced/reopened repository handles retain lifecycle ownership', () => {
  paired(
    (context) => {
      const prepared = context.prepare(context.db)
      assert.equal(Reflect.apply(context.create, undefined, [draft()]), 'first')
      closeDb()
      const closedPrepare = attempt(() => context.prepare(context.db))
      const closedRun = attempt(() => Reflect.apply(prepared.run, prepared, [values()]))
      const missing = attempt(() => Reflect.apply(context.create, undefined, [draft()]))
      assert.equal(closedPrepare.ok, false)
      assert.equal(closedRun.ok, false)
      assert.equal(missing.ok, false)
      const replacement = fixture()
      assert.equal(Reflect.apply(context.create, undefined, [draft()]), 'second')
      assert.equal(row(replacement.db)?.id, 'second')
      closeDb()
      const reopened = initDbAtPath(context.file)
      handles.add(reopened)
      assert.equal(row(reopened)?.id, 'first')
      assert.equal(Reflect.apply(context.create, undefined, [draft()]), 'third')
      assert.equal(count(reopened), 2)
      closeDb()
      return [comparable(closedPrepare), comparable(closedRun), comparable(missing)]
    },
    { ids: ['first', 'second', 'third'] },
  )
})

test('native small and 4/8 MiB UTF8 source preserve exact bytes without a new size cap', () => {
  for (const bytes of [16, 4 * 1024 * 1024, 8 * 1024 * 1024])
    paired((context) => {
      const code = '😀'.repeat(bytes / 4)
      const result = rawRun(context, values({ code }))
      assert.equal(result.ok, true)
      const stored = row(context.db)?.code
      assert.equal(typeof stored, 'string')
      assert.ok(typeof stored === 'string')
      assert.equal(Buffer.byteLength(stored, 'utf8'), bytes)
      assert.equal(
        crypto.createHash('sha256').update(stored).digest('hex'),
        crypto.createHash('sha256').update(code).digest('hex'),
      )
      return { bytes, hash: crypto.createHash('sha256').update(stored).digest('hex') }
    })
})

function wrongSchemaOrder(db: Database.Database, input: RawValues) {
  return createDrizzleClient(db)
    .insert(userScripts)
    .values({
      id: sql`${sql.placeholder('id')}`,
      name: sql`${sql.placeholder('name')}`,
      namespace: sql`${sql.placeholder('namespace')}`,
      identity_name: sql`${sql.placeholder('identityName')}`,
      description: sql`${sql.placeholder('description')}`,
      version: sql`${sql.placeholder('version')}`,
      match_urls_json: sql`${sql.placeholder('matchUrlsJson')}`,
      include_rules_json: sql`${sql.placeholder('includeRulesJson')}`,
      exclude_rules_json: sql`${sql.placeholder('excludeRulesJson')}`,
      exclude_match_rules_json: sql`${sql.placeholder('excludeMatchRulesJson')}`,
      grant_json: sql`${sql.placeholder('grantJson')}`,
      connect_json: sql`${sql.placeholder('connectJson')}`,
      noframes: sql`${sql.placeholder('noframes')}`,
      run_at: sql`${sql.placeholder('runAt')}`,
      update_url: sql`${sql.placeholder('updateUrl')}`,
      download_url: sql`${sql.placeholder('downloadUrl')}`,
      last_install_url: sql`${sql.placeholder('lastInstallUrl')}`,
      antifeature_json: sql`${sql.placeholder('antifeatureJson')}`,
      icon_url: sql`${sql.placeholder('iconUrl')}`,
      code: sql`${sql.placeholder('code')}`,
      file_path: sql`${sql.placeholder('filePath')}`,
      site_ids_json: sql`${sql.placeholder('siteIdsJson')}`,
      enabled: sql`${sql.placeholder('enabled')}`,
      auto_update_enabled: sql`${sql.placeholder('autoUpdateEnabled')}`,
      created_at: sql`${sql.placeholder('now')}`,
      updated_at: sql`${sql.placeholder('now')}`,
      deleted_at: sql`null`,
    })
    .prepare()
    .run(input)
}

test('native negative controls prove both-success container storage differences for order and bound NULL', () => {
  const oldColumns = [
    'id',
    'name',
    'namespace',
    'identity_name',
    'description',
    'version',
    'match_urls_json',
    'include_rules_json',
    'exclude_rules_json',
    'exclude_match_rules_json',
    'grant_json',
    'connect_json',
    'noframes',
    'run_at',
    'update_url',
    'download_url',
    'last_install_url',
    'antifeature_json',
    'icon_url',
    'code',
    'file_path',
    'site_ids_json',
    'enabled',
    'auto_update_enabled',
    'created_at',
    'updated_at',
  ]
  for (const mode of ['schema-order', 'bound-null']) {
    const input =
      mode === 'schema-order'
        ? values({ namespace: [], description: ['desc', 'fill'] })
        : values({ noframes: [0, 'document-start'], updateUrl: [] })
    const observed = []
    for (const wrong of [false, true]) {
      const { db } = fixture()
      try {
        let result: Database.RunResult
        if (!wrong) {
          const prepared = oldPrepareCreateUserScriptInsert(db)
          result = Reflect.apply(prepared.run, prepared, [input])
        } else if (mode === 'schema-order') result = wrongSchemaOrder(db, input)
        else {
          const columns = [...oldColumns],
            args = vector(input)
          columns.splice(14, 0, 'deleted_at')
          args.splice(14, 0, null)
          result = db
            .prepare(
              `INSERT INTO user_scripts (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`,
            )
            .run(...args)
        }
        assert.equal(result.changes, 1)
        observed.push(row(db))
      } finally {
        closeDb()
      }
    }
    assert.notDeepEqual(observed[1], observed[0])
    if (mode === 'schema-order') {
      assert.equal(observed[0]?.description, 'fill')
      assert.equal(observed[1]?.description, 'desc')
    } else {
      assert.equal(observed[0]?.deleted_at, null)
      assert.equal(observed[1]?.deleted_at, 'document-end')
      assert.equal(observed[0]?.update_url, 'document-end')
      assert.equal(observed[1]?.update_url, null)
    }
  }
})
