import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { createHash } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'
import {
  closeDb,
  getDb,
  getKnownMigrations,
  initDbAtPath,
  initDbAtPathWithMigrationSafety,
} from '../../electron/db/connection'
import { runMigrations } from '../../electron/db/migrate'
import {
  getMigrationFailureMarkerPath,
  restoreDatabaseFromBackup,
  writeMigrationFailureMarker,
  verifyMigrationBackup,
  assertMigrationRetryAllowed,
  retainNewestMigrationBackups,
} from '../../electron/backup/sqliteMigrationBackup'
import {
  getMigrationCheckpointPath,
  checkpointPendingKeys,
  readMigrationCheckpoint,
  writeMigrationCheckpoint,
  type MigrationCheckpoint,
} from '../../src/main/services/backup/lib/migration-checkpoint'
import { inspectUpgradeRecovery, resolveUpgrade } from '../../src/main/db/resolve-upgrade'
import { CREATE_DRIZZLE_LEDGER, drizzleIdentities } from '../../src/main/db/drizzle-ledger'
import {
  readDatabaseState,
  readCompositeDatabaseState,
  validateDatabaseState,
} from '../../src/main/db/legacy-ledger-validation'
import { resourceFixture, quietLogger } from './drizzle-migration-test-helpers'
import { parseUpgradeMaintenanceCommand } from '../../src/main/services/backup/lib/upgrade-maintenance-command'
import assert from 'node:assert/strict'

const root = path.resolve('tmp/upgrade-resolution-tests')
fs.mkdirSync(root, { recursive: true })
const directories: string[] = []
const handles: Database.Database[] = []
const legacyTimestamp = '2026-11-08T10:00:00.000Z'

function open(filePath: string, readonly = false) {
  const database = new Database(filePath, { readonly, fileMustExist: true })
  handles.push(database)
  return database
}

async function preparedTarget() {
  const userData = fs.mkdtempSync(path.join(root, 'profile-'))
  directories.push(userData)
  const databasePath = path.join(userData, 'data', 'algo-learning.sqlite')
  const backupDirectory = path.join(userData, 'backups')
  fs.mkdirSync(path.dirname(databasePath))
  const source = new Database(databasePath)
  source.exec(fs.readFileSync('tests/db/fixtures/rc1.schema.sql', 'utf8'))
  source.exec(
    "CREATE TABLE custom_records (value TEXT); INSERT INTO custom_records VALUES ('source'); CREATE VIEW custom_view AS SELECT * FROM custom_records",
  )
  source.close()
  // The released format-1 contract allows custom objects; Drizzle adoption is a separate strict check.
  const database = await initDbAtPathWithMigrationSafety(databasePath, {
    migrations: getKnownMigrations(),
    backupDir: backupDirectory,
  })
  database.exec("INSERT INTO custom_records VALUES ('post-upgrade')")
  database.exec(`
    INSERT INTO problems(id,platform,platform_problem_id,canonical_url,first_seen_at,created_at,updated_at)
    VALUES ('maintenance-problem','codeforces','fixture','https://example.test/fixture',1,1,1);
    INSERT INTO problem_visits(id,problem_id,platform,url,entered_at,created_at,updated_at)
    VALUES ('maintenance-visit','maintenance-problem','codeforces','https://example.test/fixture',1,1,1);
  `)
  closeDb()
  const completed = readMigrationCheckpoint(databasePath, backupDirectory)
  if (!completed) throw new Error('Test fixture did not produce a checkpoint')
  const checkpoint: MigrationCheckpoint = { ...completed, state: 'prepared' }
  writeMigrationCheckpoint(databasePath, backupDirectory, checkpoint)
  return { userData, databasePath, backupDirectory, checkpoint }
}

async function shippedLegacyAttempt(completeTarget: boolean) {
  const userData = fs.mkdtempSync(path.join(root, 'shipped-legacy-'))
  directories.push(userData)
  const databasePath = path.join(userData, 'data', 'algo-learning.sqlite')
  const backupDirectory = path.join(userData, 'backups')
  fs.mkdirSync(path.dirname(databasePath))
  fs.mkdirSync(backupDirectory)
  const database = new Database(databasePath)
  handles.push(database)
  database.pragma('foreign_keys = ON')
  runMigrations(database, getKnownMigrations().slice(0, 28))
  database
    .prepare(
      `
    INSERT INTO problems(id,platform,platform_problem_id,canonical_url,first_seen_at,created_at,updated_at)
    VALUES ('legacy-problem','codeforces','legacy','https://example.test/legacy',?,?,?)
  `,
    )
    .run(legacyTimestamp, legacyTimestamp, legacyTimestamp)
  database
    .prepare(
      `
    INSERT INTO problem_visits(id,problem_id,platform,url,entered_at,created_at,updated_at)
    VALUES ('legacy-visit','legacy-problem','codeforces','https://example.test/legacy',?,?,?)
  `,
    )
    .run(legacyTimestamp, legacyTimestamp, legacyTimestamp)
  const backupPath = path.join(backupDirectory, 'algo-learning-pre-migration-20261108100000.sqlite')
  // Real shipped 2.0.0 shape: source 001-028, pending 029, no format1 checkpoint/manifest.
  await database.backup(backupPath)
  if (completeTarget) runMigrations(database, getKnownMigrations().slice(28, 29))
  database.close()
  const markerPath = writeMigrationFailureMarker(backupDirectory, databasePath, {
    databasePath,
    backupPath,
    failedAt: legacyTimestamp,
    pendingMigrations: getKnownMigrations()
      .slice(28, 29)
      .map(({ version, name }) => ({ version, name })),
    error: 'synthetic shipped 2.0.0 initialization failure',
  })
  return { userData, databasePath, backupDirectory, backupPath, markerPath }
}

afterEach(() => {
  vi.restoreAllMocks()
  closeDb()
  for (const database of handles.splice(0)) if (database.open) database.close()
  for (const directory of directories.splice(0)) {
    expect(path.resolve(directory).startsWith(`${root}${path.sep}`)).toBe(true)
    fs.rmSync(directory, { recursive: true, force: true, maxRetries: 8, retryDelay: 50 })
  }
})

for (const resolution of ['keep-current', 'retry-source'] as const) {
  it(`resolves a shipped 2.0.0 prefix28 to29 failure with ${resolution} before a fresh protected upgrade to30`, async () => {
    const { userData, databasePath, backupDirectory, backupPath, markerPath } =
      await shippedLegacyAttempt(resolution === 'keep-current')
    const original = fs.readFileSync(markerPath)
    const match = inspectUpgradeRecovery(userData).match(/Upgrade attempt: ([a-f0-9-]+)/)
    if (!match) throw new Error('Missing legacy attempt ID')
    const attemptId = match[1]
    await resolveUpgrade(userData, { attemptId, resolution })
    const resolved = readMigrationCheckpoint(databasePath, backupDirectory)
    expect(resolved?.targetLedger.at(-1)?.version).toBe(29)
    expect(resolved?.source.ledger.at(-1)?.version).toBe(28)
    expect(resolved?.state).toBe(`resolved-${resolution}`)
    const current = open(databasePath, true)
    expect(current.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()).toEqual({
      version: resolution === 'keep-current' ? 29 : 28,
    })
    // New orphan cleanup writes Unix milliseconds and must not touch an earlier TEXT schema.
    expect(
      current
        .prepare('SELECT left_at, updated_at FROM problem_visits WHERE id=?')
        .get('legacy-visit'),
    ).toEqual({
      left_at: null,
      updated_at: legacyTimestamp,
    })
    current.close()
    await expect(resolveUpgrade(userData, { attemptId, resolution })).resolves.toContain(
      'already verified',
    )
    const upgraded = await initDbAtPathWithMigrationSafety(databasePath, {
      backupDir: backupDirectory,
    })
    expect(upgraded.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()).toEqual(
      { version: 30 },
    )
    expect(
      upgraded
        .prepare('SELECT left_at, leave_reason FROM problem_visits WHERE id=?')
        .get('legacy-visit'),
    ).toEqual({
      left_at: Date.parse(legacyTimestamp),
      leave_reason: 'startup_recovery',
    })
    const next = readMigrationCheckpoint(databasePath, backupDirectory)
    expect(next?.state).toBe('completed')
    expect(next?.attemptId).not.toBe(attemptId)
    expect(next?.source.ledger.at(-1)?.version).toBe(resolution === 'keep-current' ? 29 : 28)
    expect(
      open(backupPath, true).prepare('SELECT MAX(version) AS version FROM schema_migrations').get(),
    ).toEqual({ version: 28 })
    const originalAudit = fs
      .readdirSync(backupDirectory)
      .find((name) => name.startsWith('algo-learning.sqlite.legacy-marker-'))
    if (!originalAudit) throw new Error('Missing original legacy marker audit')
    expect(fs.readFileSync(path.join(backupDirectory, originalAudit))).toEqual(original)
  })
}

for (const mismatch of ['empty', 'gap', 'wrong-name', 'future'] as const) {
  it(`refuses a shipped legacy marker with ${mismatch} pending history`, async () => {
    const { userData, databasePath, backupDirectory, backupPath } = await shippedLegacyAttempt(true)
    const pending = getKnownMigrations()
      .slice(mismatch === 'gap' ? 29 : 28, mismatch === 'gap' ? 30 : 29)
      .map(({ version, name }) => ({ version, name }))
    const marker = {
      databasePath,
      backupPath,
      failedAt: legacyTimestamp,
      error: 'synthetic historical mismatch',
      pendingMigrations:
        mismatch === 'empty'
          ? []
          : mismatch === 'wrong-name'
            ? [{ version: 29, name: 'incorrect' }]
            : mismatch === 'future'
              ? [...pending, { version: 999, name: 'future' }]
              : pending,
    }
    writeMigrationFailureMarker(backupDirectory, databasePath, marker)
    expect(() => inspectUpgradeRecovery(userData)).toThrow()
    expect(fs.existsSync(getMigrationCheckpointPath(databasePath))).toBe(false)
    await expect(
      initDbAtPathWithMigrationSafety(databasePath, { backupDir: backupDirectory }),
    ).rejects.toThrow('verified recovery')
    expect(() => getDb()).toThrow('not initialized')
  })
}

it('keeps a fully committed current database, preserves post-upgrade data/custom objects and allows restart', async () => {
  const { userData, databasePath, backupDirectory, checkpoint } = await preparedTarget()
  await expect(
    initDbAtPathWithMigrationSafety(databasePath, {
      backupDir: backupDirectory,
      migrations: getKnownMigrations(),
    }),
  ).rejects.toThrow('verified recovery')
  await expect(
    resolveUpgrade(userData, { attemptId: checkpoint.attemptId, resolution: 'keep-current' }),
  ).resolves.toContain('retained')
  expect(readMigrationCheckpoint(databasePath, backupDirectory)?.state).toBe(
    'resolved-keep-current',
  )
  expect(open(databasePath, true).prepare('SELECT * FROM custom_view').all()).toEqual([
    { value: 'source' },
    { value: 'post-upgrade' },
  ])
  expect(
    open(databasePath, true)
      .prepare('SELECT left_at, leave_reason FROM problem_visits WHERE id=?')
      .get('maintenance-visit'),
  ).toEqual({
    left_at: 1,
    leave_reason: 'startup_recovery',
  })
  await expect(
    resolveUpgrade(userData, { attemptId: checkpoint.attemptId, resolution: 'keep-current' }),
  ).resolves.toContain('already verified')
  const reopened = await initDbAtPathWithMigrationSafety(databasePath, {
    backupDir: backupDirectory,
    migrations: getKnownMigrations(),
  })
  expect(reopened.prepare('SELECT count(*) AS count FROM custom_records').get()).toEqual({
    count: 2,
  })
})

it('verifies restored source and authorizes a new protected attempt without migrating in the command', async () => {
  const { userData, databasePath, backupDirectory, checkpoint } = await preparedTarget()
  let restored = checkpoint
  restoreDatabaseFromBackup(path.join(backupDirectory, checkpoint.backupBasename), databasePath, {
    attemptId: checkpoint.attemptId,
    expectedSource: checkpoint.source,
    expectedSha256: checkpoint.backupSha256,
    beforeDisplace: (recovery) => {
      restored = { ...checkpoint, recovery, state: 'restoring' }
      writeMigrationCheckpoint(databasePath, backupDirectory, restored)
    },
  })
  writeMigrationCheckpoint(databasePath, backupDirectory, { ...restored, state: 'restored' })
  await expect(
    resolveUpgrade(userData, { attemptId: checkpoint.attemptId, resolution: 'retry-source' }),
  ).resolves.toContain('did not run migrations')
  const source = open(databasePath, true)
  expect(source.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()).toEqual({
    version: 29,
  })
  source.close()
  await expect(
    resolveUpgrade(userData, { attemptId: checkpoint.attemptId, resolution: 'retry-source' }),
  ).resolves.toContain('already verified')
  await initDbAtPathWithMigrationSafety(databasePath, {
    backupDir: backupDirectory,
    migrations: getKnownMigrations(),
  })
  expect(readMigrationCheckpoint(databasePath, backupDirectory)?.attemptId).not.toBe(
    checkpoint.attemptId,
  )
})

for (const failure of [
  'wrong-id',
  'partial-schema',
  'future-ledger',
  'checkpoint-write',
  'backup',
  'source-tamper',
  'close',
]) {
  it(`keeps startup blocked on ${failure}`, async () => {
    const { userData, databasePath, backupDirectory, checkpoint } = await preparedTarget()
    if (failure === 'partial-schema')
      open(databasePath).exec('ALTER TABLE problems ADD COLUMN unexpected INTEGER')
    if (failure === 'future-ledger')
      open(databasePath).exec("INSERT INTO schema_migrations VALUES (999,'future',0)")
    if (failure === 'checkpoint-write') {
      const rename = fs.renameSync
      vi.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
        if (String(to) === getMigrationCheckpointPath(databasePath))
          throw new Error('checkpoint write failed')
        rename(from, to)
      })
    }
    if (failure === 'backup')
      vi.spyOn(Database.prototype, 'backup').mockRejectedValue(new Error('backup failed'))
    if (failure === 'source-tamper')
      fs.appendFileSync(path.join(backupDirectory, checkpoint.backupBasename), Buffer.from([1]))
    if (failure === 'close') {
      const close = Database.prototype.close
      vi.spyOn(Database.prototype, 'close').mockImplementation(function (
        this: Database.Database,
      ): Database.Database {
        if (path.resolve(this.name) === databasePath) {
          close.call(this)
          throw new Error('current close failed')
        }
        return close.call(this)
      })
    }
    await expect(
      resolveUpgrade(userData, {
        attemptId:
          failure === 'wrong-id' ? '12345678-1234-4123-8123-123456789abc' : checkpoint.attemptId,
        resolution: 'keep-current',
      }),
    ).rejects.toThrow()
    expect(readMigrationCheckpoint(databasePath, backupDirectory)?.state).toBe('prepared')
    await expect(
      initDbAtPathWithMigrationSafety(databasePath, {
        backupDir: backupDirectory,
        migrations: getKnownMigrations(),
      }),
    ).rejects.toThrow('verified recovery')
  })
}

it('refuses retry-source for upgraded data and refuses a missing recorded recovery set', async () => {
  const { userData, databasePath, backupDirectory, checkpoint } = await preparedTarget()
  await expect(
    resolveUpgrade(userData, { attemptId: checkpoint.attemptId, resolution: 'retry-source' }),
  ).rejects.toThrow()
  writeMigrationCheckpoint(databasePath, backupDirectory, {
    ...checkpoint,
    state: 'restored',
    recovery: {
      directoryBasename: `algo-learning.sqlite.recovery-${checkpoint.attemptId}`,
      files: ['main'],
    },
  })
  await expect(
    resolveUpgrade(userData, { attemptId: checkpoint.attemptId, resolution: 'keep-current' }),
  ).rejects.toThrow()
  expect(readMigrationCheckpoint(databasePath, backupDirectory)?.state).toBe('restored')
})

for (const mismatch of ['backup', 'pending']) {
  it(`refuses a same-ID failure marker with a different ${mismatch}`, async () => {
    const { userData, databasePath, backupDirectory, checkpoint } = await preparedTarget()
    const marker = {
      databasePath,
      backupPath: path.join(backupDirectory, checkpoint.backupBasename),
      attemptId: checkpoint.attemptId,
      failedAt: new Date().toISOString(),
      pendingMigrations: checkpoint.targetLedger.slice(checkpoint.source.ledger.length),
      error: 'synthetic failure',
    }
    const mismatched = {
      ...marker,
      backupPath:
        mismatch === 'backup' ? path.join(backupDirectory, 'different.sqlite') : marker.backupPath,
      pendingMigrations: mismatch === 'pending' ? [] : marker.pendingMigrations,
    }
    writeMigrationFailureMarker(backupDirectory, databasePath, mismatched)
    await expect(
      resolveUpgrade(userData, { attemptId: checkpoint.attemptId, resolution: 'keep-current' }),
    ).rejects.toThrow()
    expect(readMigrationCheckpoint(databasePath, backupDirectory)?.state).toBe('prepared')
    writeMigrationFailureMarker(backupDirectory, databasePath, marker)
    await resolveUpgrade(userData, { attemptId: checkpoint.attemptId, resolution: 'keep-current' })
    writeMigrationFailureMarker(backupDirectory, databasePath, mismatched)
    await expect(
      initDbAtPathWithMigrationSafety(databasePath, {
        backupDir: backupDirectory,
        migrations: getKnownMigrations(),
      }),
    ).rejects.toThrow('verified recovery')
    expect(() => getDb()).toThrow('not initialized')
    writeMigrationFailureMarker(backupDirectory, databasePath, marker)
    await initDbAtPathWithMigrationSafety(databasePath, {
      backupDir: backupDirectory,
      migrations: getKnownMigrations(),
    })
  })
}

for (const damage of ['missing', 'corrupt', 'prepared', 'snapshot']) {
  it(`blocks normal startup when the verified resolution audit is ${damage}`, async () => {
    const { userData, databasePath, backupDirectory, checkpoint } = await preparedTarget()
    await resolveUpgrade(userData, { attemptId: checkpoint.attemptId, resolution: 'keep-current' })
    const directory = path.join(backupDirectory, 'resolutions')
    const auditPath = path.join(directory, `${checkpoint.attemptId}.keep-current.json`)
    if (damage === 'missing') fs.rmSync(auditPath)
    if (damage === 'corrupt') fs.writeFileSync(auditPath, '{invalid')
    if (damage === 'prepared')
      fs.writeFileSync(
        auditPath,
        fs.readFileSync(auditPath, 'utf8').replace('"verified"', '"prepared"'),
      )
    if (damage === 'snapshot') {
      const snapshot = fs.readdirSync(directory).find((file) => file.endsWith('.sqlite'))
      if (!snapshot) throw new Error('Missing protected current snapshot')
      fs.appendFileSync(path.join(directory, snapshot), Buffer.from([1]))
    }
    await expect(
      initDbAtPathWithMigrationSafety(databasePath, {
        backupDir: backupDirectory,
        migrations: getKnownMigrations(),
      }),
    ).rejects.toThrow('verified recovery')
    expect(() => getDb()).toThrow('not initialized')
    expect(readMigrationCheckpoint(databasePath, backupDirectory)?.state).toBe(
      'resolved-keep-current',
    )
    expect(
      open(databasePath, true).prepare('SELECT count(*) AS count FROM custom_records').get(),
    ).toEqual({
      count: 2,
    })
  })
}

it('associates a valid legacy marker deterministically, preserves its exact original bytes and resolves without deletion', async () => {
  const { userData, databasePath, backupDirectory, checkpoint } = await preparedTarget()
  fs.rmSync(getMigrationCheckpointPath(databasePath))
  const markerPath = writeMigrationFailureMarker(backupDirectory, databasePath, {
    databasePath,
    backupPath: path.join(backupDirectory, checkpoint.backupBasename),
    failedAt: new Date().toISOString(),
    pendingMigrations: checkpoint.targetLedger.slice(checkpoint.source.ledger.length),
    error: 'legacy failure',
    restoreError: 'legacy restoration interrupted',
  })
  const original = fs.readFileSync(markerPath)
  const first = inspectUpgradeRecovery(userData)
  expect(inspectUpgradeRecovery(userData)).toBe(first)
  expect(fs.existsSync(getMigrationCheckpointPath(databasePath))).toBe(false)
  const match = first.match(/Upgrade attempt: ([a-f0-9-]+)/)
  if (!match) throw new Error('Expected inspected attempt UUID')
  const attemptId = match[1]
  expect(attemptId[14]).toBe('5')
  await resolveUpgrade(userData, { attemptId, resolution: 'keep-current' })
  expect(fs.existsSync(markerPath)).toBe(true)
  const auditName = fs
    .readdirSync(backupDirectory)
    .find((name) => name.startsWith('algo-learning.sqlite.legacy-marker-'))
  if (!auditName) throw new Error('Missing original marker audit')
  expect(fs.readFileSync(path.join(backupDirectory, auditName))).toEqual(original)
  await expect(
    resolveUpgrade(userData, { attemptId, resolution: 'keep-current' }),
  ).resolves.toContain('already verified')
  await initDbAtPathWithMigrationSafety(databasePath, {
    backupDir: backupDirectory,
    migrations: getKnownMigrations(),
  })
})

it('resumes a verified legacy source retry when failure archival completed before checkpoint replacement failed', async () => {
  const { userData, databasePath, backupDirectory, checkpoint } = await preparedTarget()
  restoreDatabaseFromBackup(path.join(backupDirectory, checkpoint.backupBasename), databasePath, {
    attemptId: checkpoint.attemptId,
    expectedSource: checkpoint.source,
    expectedSha256: checkpoint.backupSha256,
  })
  fs.rmSync(getMigrationCheckpointPath(databasePath))
  const markerPath = writeMigrationFailureMarker(backupDirectory, databasePath, {
    databasePath,
    backupPath: path.join(backupDirectory, checkpoint.backupBasename),
    failedAt: new Date().toISOString(),
    pendingMigrations: checkpoint.targetLedger.slice(checkpoint.source.ledger.length),
    error: 'legacy failure',
  })
  const match = inspectUpgradeRecovery(userData).match(/Upgrade attempt: ([a-f0-9-]+)/)
  if (!match) throw new Error('Missing legacy attempt ID')
  const attemptId = match[1]
  await resolveUpgrade(userData, { attemptId, resolution: 'retry-source' })
  const rename = fs.renameSync
  vi.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
    if (String(to) === getMigrationCheckpointPath(databasePath))
      throw new Error('new checkpoint replacement interrupted')
    rename(from, to)
  })
  await expect(
    initDbAtPathWithMigrationSafety(databasePath, {
      backupDir: backupDirectory,
      migrations: getKnownMigrations(),
    }),
  ).rejects.toThrow('new checkpoint replacement interrupted')
  expect(() => getDb()).toThrow('not initialized')
  expect(fs.existsSync(markerPath)).toBe(false)
  expect(fs.existsSync(`${markerPath}.resolved-${attemptId}.json`)).toBe(true)
  expect(readMigrationCheckpoint(databasePath, backupDirectory)?.state).toBe(
    'resolved-retry-source',
  )
  vi.restoreAllMocks()
  await expect(
    resolveUpgrade(userData, { attemptId, resolution: 'retry-source' }),
  ).resolves.toContain('already verified')
  await initDbAtPathWithMigrationSafety(databasePath, {
    backupDir: backupDirectory,
    migrations: getKnownMigrations(),
  })
  expect(readMigrationCheckpoint(databasePath, backupDirectory)?.state).toBe('completed')
  expect(readMigrationCheckpoint(databasePath, backupDirectory)?.attemptId).not.toBe(attemptId)
})

it('repeats interrupted legacy association safely and never accepts a missing original audit', async () => {
  const { userData, databasePath, backupDirectory, checkpoint } = await preparedTarget()
  fs.rmSync(getMigrationCheckpointPath(databasePath))
  const markerPath = writeMigrationFailureMarker(backupDirectory, databasePath, {
    databasePath,
    backupPath: path.join(backupDirectory, checkpoint.backupBasename),
    failedAt: new Date().toISOString(),
    pendingMigrations: checkpoint.targetLedger.slice(checkpoint.source.ledger.length),
    error: 'legacy failure',
  })
  const original = fs.readFileSync(markerPath)
  const match = inspectUpgradeRecovery(userData).match(/Upgrade attempt: ([a-f0-9-]+)/)
  if (!match) throw new Error('Missing legacy attempt ID')
  const attemptId = match[1]
  const rename = fs.renameSync
  vi.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
    if (String(to) === markerPath) throw new Error('link update interrupted')
    rename(from, to)
  })
  await expect(resolveUpgrade(userData, { attemptId, resolution: 'keep-current' })).rejects.toThrow(
    'link update interrupted',
  )
  expect(fs.readFileSync(markerPath)).toEqual(original)
  expect(readMigrationCheckpoint(databasePath, backupDirectory)?.state).toBe('prepared')
  vi.restoreAllMocks()
  await resolveUpgrade(userData, { attemptId, resolution: 'keep-current' })
  const auditName = fs
    .readdirSync(backupDirectory)
    .find((name) => name.startsWith('algo-learning.sqlite.legacy-marker-'))
  if (!auditName) throw new Error('Missing raw marker audit')
  fs.rmSync(path.join(backupDirectory, auditName))
  await expect(
    resolveUpgrade(userData, { attemptId, resolution: 'keep-current' }),
  ).rejects.toThrow()
  await expect(
    initDbAtPathWithMigrationSafety(databasePath, {
      backupDir: backupDirectory,
      migrations: getKnownMigrations(),
    }),
  ).rejects.toThrow('verified recovery')
})

it('strictly parses maintenance UUID, action, duplicates, unsupported flags and paths', () => {
  const id = '12345678-1234-4123-8123-123456789abc'
  expect(parseUpgradeMaintenanceCommand([])).toEqual({ kind: 'normal' })
  expect(
    parseUpgradeMaintenanceCommand([`--resolve-upgrade=${id}`, '--resolution=keep-current']),
  ).toEqual({
    kind: 'resolve',
    request: { attemptId: id, resolution: 'keep-current' },
  })
  for (const flags of [
    ['--resolve-upgrade=bad', '--resolution=keep-current'],
    [`--resolve-upgrade=${id}`, '--resolution=unknown'],
    [`--resolve-upgrade=${id}`, '--resolution=keep-current', '--resolution=retry-source'],
    [`--resolve-upgrade=${id}`, '--resolution=keep-current', '--db-path=elsewhere'],
    [`--resolve-upgrade=${id}`, '--resolution=keep-current', 'elsewhere.sqlite'],
    ['elsewhere.sqlite', `--resolve-upgrade=${id}`, '--resolution=keep-current'],
    ['--recover-db'],
    ['--restore-upgrade'],
    ['--migration-path=elsewhere'],
    ['--upgrade-recovery=whatever'],
    ['--resolution=keep-current'],
  ])
    expect(parseUpgradeMaintenanceCommand(flags).kind).toBe('invalid')
})

async function compositeAttempt(sourceKind: 'absent' | 'empty' | 'baseline' = 'baseline') {
  const userData = fs.mkdtempSync(path.join(root, 'composite-'))
  directories.push(userData)
  const databasePath = path.join(userData, 'data', 'algo-learning.sqlite')
  const backupDirectory = path.join(userData, 'backups')
  if (sourceKind === 'baseline') {
    await initDbAtPathWithMigrationSafety(databasePath, {
      backupDir: backupDirectory,
      logger: quietLogger,
    })
  } else {
    const initial = initDbAtPath(databasePath)
    if (sourceKind === 'empty') initial.exec(CREATE_DRIZZLE_LEDGER)
  }
  getDb()
    .prepare('INSERT INTO notes(id,title,file_path,created_at,updated_at) VALUES (?,?,?,?,?)')
    .run('composite-note', 'source', 'synthetic.md', 0, 0)
  closeDb()
  const drizzle = resourceFixture(userData, "UPDATE notes SET title='migrated';")
  const target = await initDbAtPathWithMigrationSafety(databasePath, {
    backupDir: backupDirectory,
    drizzle,
    logger: quietLogger,
  })
  target
    .prepare('INSERT INTO notes(id,title,file_path,created_at,updated_at) VALUES (?,?,?,?,?)')
    .run('later-note', 'later user data', 'later.md', 0, 0)
  closeDb()
  const completed = readMigrationCheckpoint(databasePath, backupDirectory)
  if (!completed || completed.formatVersion !== 2) throw new Error('Expected composite checkpoint')
  const checkpoint: typeof completed = { ...completed, state: 'prepared' }
  writeMigrationCheckpoint(databasePath, backupDirectory, checkpoint)
  return { userData, databasePath, backupDirectory, checkpoint, drizzle }
}

for (const kind of ['absent', 'empty', 'baseline'] as const) {
  for (const resolution of ['keep-current', 'retry-source'] as const) {
    it(`resolves composite ${kind} source with ${resolution}, preserving exact history and format-2 evidence`, async () => {
      const { userData, databasePath, backupDirectory, checkpoint, drizzle } =
        await compositeAttempt(kind)
      expect(checkpoint.source.ledger).toEqual(checkpoint.targetLedger)
      expect(checkpoint.source.drizzleLedger).toEqual(
        kind === 'absent'
          ? null
          : drizzleIdentities(drizzle.expected.slice(0, kind === 'empty' ? 0 : 1)),
      )
      const backupPath = path.join(backupDirectory, checkpoint.backupBasename)
      expect(JSON.parse(fs.readFileSync(`${backupPath}.verified.json`, 'utf8'))).toMatchObject({
        formatVersion: 2,
        source: checkpoint.source,
      })
      expect(verifyMigrationBackup(backupPath, checkpoint.source, checkpoint.backupSha256)).toEqual(
        checkpoint.source,
      )
      if (kind === 'baseline') {
        const target = open(databasePath, true)
        expect(readDatabaseState(target).schemaHash).toBe(checkpoint.source.schemaHash)
        target.close()
      }
      await expect(
        initDbAtPathWithMigrationSafety(databasePath, {
          backupDir: backupDirectory,
          drizzle,
          logger: quietLogger,
        }),
      ).rejects.toThrow('verified recovery')
      await expect(
        initDbAtPathWithMigrationSafety(databasePath, {
          backupDir: backupDirectory,
          migrations: [],
          drizzle: { folder: 'missing' },
        }),
      ).rejects.toThrow('verified recovery')
      if (resolution === 'retry-source') {
        restoreDatabaseFromBackup(backupPath, databasePath, {
          attemptId: checkpoint.attemptId,
          expectedSource: checkpoint.source,
          expectedSha256: checkpoint.backupSha256,
          beforeDisplace: (recovery) =>
            writeMigrationCheckpoint(databasePath, backupDirectory, {
              ...checkpoint,
              state: 'restoring',
              recovery,
            }),
        })
      }
      const request = { attemptId: checkpoint.attemptId, resolution }
      await expect(resolveUpgrade(userData, request, { drizzle })).resolves.toContain(
        resolution === 'keep-current' ? 'retained' : 'did not run migrations',
      )
      const current = open(databasePath, true)
      expect(readCompositeDatabaseState(current, drizzle.expected).drizzleLedger).toEqual(
        resolution === 'keep-current' ? checkpoint.targetDrizzle : checkpoint.source.drizzleLedger,
      )
      expect(current.prepare('SELECT title FROM notes ORDER BY id').all()).toEqual(
        resolution === 'keep-current'
          ? [{ title: 'migrated' }, { title: 'later user data' }]
          : [{ title: 'source' }],
      )
      current.close()
      const auditPath = path.join(
        backupDirectory,
        'resolutions',
        `${checkpoint.attemptId}.${resolution}.json`,
      )
      const audit = JSON.parse(fs.readFileSync(auditPath, 'utf8'))
      expect(audit.formatVersion).toBe(2)
      expect(audit.source.drizzleLedger).toEqual(
        resolution === 'keep-current' ? checkpoint.targetDrizzle : checkpoint.source.drizzleLedger,
      )
      expect(() => assertMigrationRetryAllowed(backupDirectory, databasePath)).not.toThrow()
      await expect(resolveUpgrade(userData, request, { drizzle })).resolves.toContain(
        'already verified',
      )
      const reopened = await initDbAtPathWithMigrationSafety(databasePath, {
        backupDir: backupDirectory,
        drizzle,
        logger: quietLogger,
      })
      expect(readCompositeDatabaseState(reopened, drizzle.expected).drizzleLedger).toEqual(
        checkpoint.targetDrizzle,
      )
      expect(() => retainNewestMigrationBackups(backupDirectory, databasePath, 1)).not.toThrow()
    })
  }
}

it('replays only an older recorded Drizzle target under newer trusted resources', async () => {
  const { userData, databasePath, backupDirectory, checkpoint, drizzle } = await compositeAttempt()
  const sql =
    "CREATE TABLE forbidden_newer_target(value TEXT);\n--> statement-breakpoint\nUPDATE notes SET title='must not run';"
  const next = {
    tag: '0002_newer',
    when: drizzle.expected[1].when + 1,
    sha256: createHash('sha256').update(sql).digest('hex'),
  }
  drizzle.expected.push(next)
  fs.writeFileSync(path.join(drizzle.folder, `${next.tag}.sql`), sql)
  fs.writeFileSync(
    path.join(drizzle.folder, 'meta', '_journal.json'),
    JSON.stringify({
      version: '7',
      dialect: 'sqlite',
      entries: drizzle.expected.map(({ tag, when }, idx) => ({
        idx,
        version: '6',
        tag,
        when,
        breakpoints: true,
      })),
    }),
  )
  await expect(
    resolveUpgrade(
      userData,
      { attemptId: checkpoint.attemptId, resolution: 'keep-current' },
      { drizzle },
    ),
  ).resolves.toContain('retained')
  const current = open(databasePath, true)
  expect(readCompositeDatabaseState(current, drizzle.expected).drizzleLedger).toEqual(
    checkpoint.targetDrizzle,
  )
  expect(
    current.prepare("SELECT name FROM sqlite_schema WHERE name='forbidden_newer_target'").get(),
  ).toBeUndefined()
  current.close()
  const later = await initDbAtPathWithMigrationSafety(databasePath, {
    backupDir: backupDirectory,
    drizzle,
    logger: quietLogger,
  })
  expect(
    later.prepare("SELECT name FROM sqlite_schema WHERE name='forbidden_newer_target'").get(),
  ).toBeDefined()
  expect(readMigrationCheckpoint(databasePath, backupDirectory)?.attemptId).not.toBe(
    checkpoint.attemptId,
  )
})

it.each(['source', 'target', 'current-hash', 'current-time', 'resource'] as const)(
  'refuses composite %s tampering even for a data-only same-schema migration',
  async (mismatch) => {
    const { userData, databasePath, backupDirectory, checkpoint, drizzle } =
      await compositeAttempt()
    if (mismatch === 'source' || mismatch === 'target') {
      const rows =
        mismatch === 'source' ? checkpoint.source.drizzleLedger : checkpoint.targetDrizzle
      if (!rows?.[0]) throw new Error('Missing fixture identity')
      rows[0].sha256 = '0'.repeat(64)
      fs.writeFileSync(getMigrationCheckpointPath(databasePath), JSON.stringify(checkpoint))
    } else if (mismatch === 'resource') {
      fs.appendFileSync(path.join(drizzle.folder, '0001_future.sql'), '\n-- tampered')
    } else {
      const database = open(databasePath)
      database.exec(
        mismatch === 'current-hash'
          ? "UPDATE __drizzle_migrations SET hash='unknown' WHERE created_at=(SELECT MAX(created_at) FROM __drizzle_migrations)"
          : 'UPDATE __drizzle_migrations SET created_at=created_at+50 WHERE created_at=(SELECT MAX(created_at) FROM __drizzle_migrations)',
      )
      expect(readDatabaseState(database).schemaHash).toBe(checkpoint.source.schemaHash)
      database.close()
    }
    await expect(
      resolveUpgrade(
        userData,
        { attemptId: checkpoint.attemptId, resolution: 'keep-current' },
        { drizzle },
      ),
    ).rejects.toThrow()
    expect(() => assertMigrationRetryAllowed(backupDirectory, databasePath)).toThrow()
  },
)

it.each(['state', 'version', 'source-history', 'snapshot-history'] as const)(
  'rejects tampered format-2 resolution %s on ordinary startup',
  async (mismatch) => {
    const { userData, databasePath, backupDirectory, checkpoint, drizzle } =
      await compositeAttempt()
    await resolveUpgrade(
      userData,
      { attemptId: checkpoint.attemptId, resolution: 'keep-current' },
      { drizzle },
    )
    const auditPath = path.join(
      backupDirectory,
      'resolutions',
      `${checkpoint.attemptId}.keep-current.json`,
    )
    const audit = JSON.parse(fs.readFileSync(auditPath, 'utf8'))
    if (mismatch === 'state') audit.state = 'prepared'
    if (mismatch === 'version') audit.formatVersion = 1
    if (mismatch === 'source-history') audit.source.drizzleLedger[1].sha256 = '0'.repeat(64)
    if (mismatch === 'snapshot-history') {
      const snapshot = open(path.join(backupDirectory, 'resolutions', audit.backupBasename))
      snapshot.exec(
        'DELETE FROM __drizzle_migrations WHERE created_at=(SELECT MAX(created_at) FROM __drizzle_migrations)',
      )
      snapshot.close()
    }
    fs.writeFileSync(auditPath, JSON.stringify(audit))
    await expect(
      initDbAtPathWithMigrationSafety(databasePath, {
        backupDir: backupDirectory,
        drizzle,
        logger: quietLogger,
      }),
    ).rejects.toThrow('verified recovery')
  },
)

it('associates a pre-checkpoint Drizzle-only marker by exact keys and retains its original bytes', async () => {
  const { userData, databasePath, backupDirectory, checkpoint, drizzle } = await compositeAttempt()
  fs.unlinkSync(getMigrationCheckpointPath(databasePath))
  const markerPath = writeMigrationFailureMarker(backupDirectory, databasePath, {
    databasePath,
    backupPath: path.join(backupDirectory, checkpoint.backupBasename),
    failedAt: new Date().toISOString(),
    pendingMigrations: [],
    pendingMigrationKeys: checkpointPendingKeys(checkpoint),
    error: 'synthetic interruption',
  })
  const original = fs.readFileSync(markerPath)
  const match = inspectUpgradeRecovery(userData, { drizzle }).match(/Upgrade attempt: ([a-f0-9-]+)/)
  if (!match) throw new Error('Missing deterministic attempt ID')
  await resolveUpgrade(userData, { attemptId: match[1], resolution: 'keep-current' }, { drizzle })
  const associated = readMigrationCheckpoint(databasePath, backupDirectory)
  expect(associated?.formatVersion).toBe(2)
  expect(associated?.attemptId[14]).toBe('5')
  const audit = fs
    .readdirSync(backupDirectory)
    .find((name) => name.startsWith('algo-learning.sqlite.legacy-marker-'))
  if (!audit) throw new Error('Missing original marker')
  expect(fs.readFileSync(path.join(backupDirectory, audit))).toEqual(original)
  expect(() => assertMigrationRetryAllowed(backupDirectory, databasePath)).not.toThrow()
})

it.each([
  { keys: [] },
  { keys: ['drizzle:0002_unknown'] },
  { keys: ['drizzle:0001_future', 'drizzle:0001_future'] },
  { keys: ['legacy:30', 'drizzle:0001_future'] },
])('refuses an unprovable pre-checkpoint Drizzle marker %j', async ({ keys }) => {
  const { userData, databasePath, backupDirectory, checkpoint, drizzle } = await compositeAttempt()
  fs.unlinkSync(getMigrationCheckpointPath(databasePath))
  const markerPath = writeMigrationFailureMarker(backupDirectory, databasePath, {
    databasePath,
    backupPath: path.join(backupDirectory, checkpoint.backupBasename),
    failedAt: new Date().toISOString(),
    pendingMigrations: [],
    pendingMigrationKeys: keys,
    error: 'synthetic unknown target',
  })
  const bytes = fs.readFileSync(markerPath)
  expect(() => inspectUpgradeRecovery(userData, { drizzle })).toThrow()
  expect(fs.readFileSync(markerPath)).toEqual(bytes)
  expect(fs.existsSync(getMigrationCheckpointPath(databasePath))).toBe(false)
})

it('validates exact composite backup rows without silently dropping state during restore verification', async () => {
  const { backupDirectory, checkpoint, drizzle } = await compositeAttempt()
  const backupPath = path.join(backupDirectory, checkpoint.backupBasename)
  const database = open(backupPath)
  const before = readDatabaseState(database)
  database.exec('DELETE FROM __drizzle_migrations')
  expect(readDatabaseState(database)).toEqual(before)
  expect(() => validateDatabaseState(database, checkpoint.source)).toThrow(/Drizzle/)
  database.close()
  expect(() => verifyMigrationBackup(backupPath, checkpoint.source)).toThrow(/Drizzle/)
  expect(drizzle.expected).toHaveLength(2)
})

it('keeps v1 fingerprint semantics while composite schema detects non-reserved sqlitex objects', async () => {
  const { databasePath, drizzle } = await compositeAttempt()
  const database = open(databasePath)
  const legacy = readDatabaseState(database)
  const composite = readCompositeDatabaseState(database, drizzle.expected)
  database.exec('CREATE TABLE sqlitex_unexpected(value TEXT)')
  expect(readDatabaseState(database)).toEqual(legacy)
  expect(() => validateDatabaseState(database, composite)).toThrow(/schema/)
})

async function scratchCleanupFixture(format: 'legacy' | 'composite') {
  const fixture =
    format === 'legacy'
      ? { ...(await preparedTarget()), drizzle: undefined }
      : await compositeAttempt()
  const { drizzle } = fixture
  const { databasePath, backupDirectory, checkpoint } = fixture
  const markerPath = writeMigrationFailureMarker(backupDirectory, databasePath, {
    databasePath,
    backupPath: path.join(backupDirectory, checkpoint.backupBasename),
    attemptId: checkpoint.attemptId,
    failedAt: new Date().toISOString(),
    pendingMigrations: checkpoint.targetLedger.slice(checkpoint.source.ledger.length),
    pendingMigrationKeys: checkpointPendingKeys(checkpoint),
    error: 'synthetic cleanup prerequisite',
  })
  return { ...fixture, drizzle, markerPath }
}

type ScratchCleanupFixture = Awaited<ReturnType<typeof scratchCleanupFixture>>
type ScratchFailureStage = 'verification' | 'replay' | 'integrity' | 'history' | 'close'

function scratchProtectedBytes(fixture: ScratchCleanupFixture) {
  const source = path.join(fixture.backupDirectory, fixture.checkpoint.backupBasename)
  return {
    source: fs.readFileSync(source),
    manifest: fs.readFileSync(`${source}.verified.json`),
    current: fs.readFileSync(fixture.databasePath),
    checkpoint: fs.readFileSync(getMigrationCheckpointPath(fixture.databasePath)),
    marker: fs.readFileSync(fixture.markerPath),
  }
}

function observeScratchCleanup(
  fixture: ScratchCleanupFixture,
  options: {
    cleanupError?: unknown
    fault?: { stage: ScratchFailureStage; error: unknown }
    wait?: { entered: () => void; release: Promise<void> }
  } = {},
) {
  const removals: string[] = []
  const candidates = new Set<Database.Database>()
  const current = new Set<Database.Database>()
  const closed: Database.Database[] = []
  const faults: ScratchFailureStage[] = []
  const nativeClose = Database.prototype.close
  const nativePragma = Database.prototype.pragma
  const nativeExec = Database.prototype.exec
  const nativePrepare = Database.prototype.prepare
  const nativeRm = fs.promises.rm
  const nativeBackup = Database.prototype.backup
  function observe(database: Database.Database): boolean {
    const name = path.resolve(database.name)
    if (name === fixture.databasePath) current.add(database)
    const directory = path.dirname(name)
    const candidate =
      path.basename(name) === 'candidate.sqlite' &&
      path.dirname(directory) === fixture.backupDirectory &&
      /^\.upgrade-validation-[a-f0-9-]{36}$/.test(path.basename(directory))
    if (candidate) candidates.add(database)
    return candidate
  }
  function fail(stage: ScratchFailureStage): void {
    if (options.fault?.stage === stage) {
      faults.push(stage)
      throw options.fault.error
    }
  }
  vi.spyOn(Database.prototype, 'close').mockImplementation(function (this: Database.Database) {
    const candidate = observe(this)
    if (candidate && !this.readonly && options.fault?.stage === 'close') {
      handles.push(this)
      fail('close')
    }
    const result = nativeClose.call(this)
    if (candidate) {
      expect(this.open).toBe(false)
      closed.push(this)
    }
    return result
  })
  vi.spyOn(Database.prototype, 'pragma').mockImplementation(function (
    this: Database.Database,
    name,
    pragmaOptions,
  ) {
    if (observe(this) && name === 'integrity_check')
      fail(this.readonly ? 'verification' : 'integrity')
    return nativePragma.call(this, name, pragmaOptions)
  })
  vi.spyOn(Database.prototype, 'exec').mockImplementation(function (
    this: Database.Database,
    source,
  ) {
    if (observe(this) && !this.readonly) fail('replay')
    return nativeExec.call(this, source)
  })
  vi.spyOn(Database.prototype, 'prepare').mockImplementation(function (
    this: Database.Database,
    source,
  ) {
    if (
      observe(this) &&
      !this.readonly &&
      source === 'SELECT version, name FROM schema_migrations ORDER BY version'
    )
      fail('history')
    return nativePrepare.call(this, source)
  })
  const backup = vi.spyOn(Database.prototype, 'backup').mockImplementation(function (
    this: Database.Database,
    destination,
    backupOptions,
  ) {
    observe(this)
    return nativeBackup.call(this, destination, backupOptions)
  })
  const remove = vi.spyOn(fs.promises, 'rm').mockImplementation(async (target, rmOptions) => {
    assert.equal(typeof target, 'string')
    assert.ok(typeof target === 'string')
    const absolute = path.resolve(target)
    assert.equal(target, absolute)
    assert.equal(path.dirname(absolute), fixture.backupDirectory)
    assert.match(
      path.basename(absolute),
      /^\.upgrade-validation-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    )
    assert.equal(fs.lstatSync(absolute).isSymbolicLink(), false)
    assert.equal(path.dirname(fs.realpathSync.native(absolute)), fixture.backupDirectory)
    expect(rmOptions).toEqual({ recursive: true, maxRetries: 3, retryDelay: 100 })
    const owned = [...candidates].filter((database) => path.dirname(database.name) === absolute)
    expect(owned.map((database) => database.readonly).sort()).toEqual([false, true])
    for (const database of owned) {
      expect(database.open).toBe(false)
      expect(closed).toContain(database)
    }
    removals.push(absolute)
    if (options.wait) {
      options.wait.entered()
      await options.wait.release
    }
    if ('cleanupError' in options) throw options.cleanupError
    await nativeRm(target, rmOptions)
  })
  return { removals, candidates, current, closed, faults, backup, remove }
}

async function assertScratchFailurePreservesProfile(
  fixture: ScratchCleanupFixture,
  before: ReturnType<typeof scratchProtectedBytes>,
) {
  expect(scratchProtectedBytes(fixture)).toEqual(before)
  expect(fs.existsSync(path.join(fixture.backupDirectory, 'resolutions'))).toBe(false)
  expect(readMigrationCheckpoint(fixture.databasePath, fixture.backupDirectory)?.state).toBe(
    'prepared',
  )
  expect(() => assertMigrationRetryAllowed(fixture.backupDirectory, fixture.databasePath)).toThrow(
    'verified recovery',
  )
  await expect(
    initDbAtPathWithMigrationSafety(fixture.databasePath, {
      backupDir: fixture.backupDirectory,
      drizzle: fixture.drizzle,
      logger: quietLogger,
    }),
  ).rejects.toThrow('verified recovery')
  expect(() => getDb()).toThrow('not initialized')
  expect(scratchProtectedBytes(fixture)).toEqual(before)
}

it.each(['legacy', 'composite'] as const)(
  'removes only the verified closed %s UUID reconstruction with one bounded native call per resolution',
  async (format) => {
    const fixture = await scratchCleanupFixture(format)
    const observation = observeScratchCleanup(fixture)
    const request = { attemptId: fixture.checkpoint.attemptId, resolution: 'keep-current' as const }
    await expect(
      resolveUpgrade(fixture.userData, request, { drizzle: fixture.drizzle }),
    ).resolves.toContain('retained')
    expect(observation.remove).toHaveBeenCalledTimes(1)
    expect(observation.removals).toHaveLength(1)
    expect(fs.existsSync(observation.removals[0])).toBe(false)
    const record = fs.readFileSync(getMigrationCheckpointPath(fixture.databasePath))
    await expect(
      resolveUpgrade(fixture.userData, request, { drizzle: fixture.drizzle }),
    ).resolves.toContain('already verified')
    expect(observation.remove).toHaveBeenCalledTimes(2)
    expect(new Set(observation.removals).size).toBe(2)
    expect(observation.removals.every((directory) => !fs.existsSync(directory))).toBe(true)
    expect(fs.readFileSync(getMigrationCheckpointPath(fixture.databasePath))).toEqual(record)
    const database = open(fixture.databasePath, true)
    expect(
      database
        .prepare(
          format === 'legacy'
            ? 'SELECT * FROM custom_records'
            : 'SELECT title FROM notes ORDER BY id',
        )
        .all(),
    ).toEqual(
      format === 'legacy'
        ? [{ value: 'source' }, { value: 'post-upgrade' }]
        : [{ title: 'migrated' }, { title: 'later user data' }],
    )
    database.close()
  },
)

for (const format of ['legacy', 'composite'] as const) {
  it.each(['ENOTEMPTY', 'EACCES', 'object', 'undefined'] as const)(
    `propagates terminal %s cleanup identity for ${format} before touching current data or resolution evidence`,
    async (kind) => {
      const fixture = await scratchCleanupFixture(format)
      const before = scratchProtectedBytes(fixture)
      const error =
        kind === 'undefined'
          ? undefined
          : kind === 'object'
            ? { unrelated: 'cleanup sentinel' }
            : Object.assign(new Error(`terminal ${kind}`), { code: kind })
      const observation = observeScratchCleanup(fixture, { cleanupError: error })
      await expect(
        resolveUpgrade(
          fixture.userData,
          { attemptId: fixture.checkpoint.attemptId, resolution: 'keep-current' },
          { drizzle: fixture.drizzle },
        ),
      ).rejects.toBe(error)
      expect(observation.remove).toHaveBeenCalledTimes(1)
      expect(observation.current.size).toBe(0)
      expect(observation.backup).not.toHaveBeenCalled()
      expect(observation.removals).toHaveLength(1)
      expect(fs.existsSync(path.join(observation.removals[0], 'candidate.sqlite'))).toBe(true)
      await assertScratchFailurePreservesProfile(fixture, before)
      expect(observation.current.size).toBe(0)
    },
  )
}

for (const format of ['legacy', 'composite'] as const) {
  it.each(['verification', 'replay', 'integrity', 'history', 'close'] as const)(
    `preserves failed ${format} reconstruction and primary identity after %s without cleanup`,
    async (stage) => {
      const fixture = await scratchCleanupFixture(format)
      const before = scratchProtectedBytes(fixture)
      const error = { stage, format }
      const observation = observeScratchCleanup(fixture, { fault: { stage, error } })
      await expect(
        resolveUpgrade(
          fixture.userData,
          { attemptId: fixture.checkpoint.attemptId, resolution: 'keep-current' },
          { drizzle: fixture.drizzle },
        ),
      ).rejects.toBe(error)
      expect(observation.faults).toEqual([stage])
      expect(observation.remove).not.toHaveBeenCalled()
      expect(observation.current.size).toBe(0)
      expect(observation.backup).not.toHaveBeenCalled()
      expect(observation.candidates.size).toBeGreaterThan(0)
      for (const database of observation.candidates) {
        expect(fs.existsSync(database.name)).toBe(true)
        expect(database.open).toBe(stage === 'close' && !database.readonly)
      }
      await assertScratchFailurePreservesProfile(fixture, before)
    },
  )
}

it.each(['legacy', 'composite'] as const)(
  'does not introduce reconstruction cleanup into %s retry-source or its idempotent repeat',
  async (format) => {
    const fixture = await scratchCleanupFixture(format)
    restoreDatabaseFromBackup(
      path.join(fixture.backupDirectory, fixture.checkpoint.backupBasename),
      fixture.databasePath,
      {
        attemptId: fixture.checkpoint.attemptId,
        expectedSource: fixture.checkpoint.source,
        expectedSha256: fixture.checkpoint.backupSha256,
        beforeDisplace: (recovery) =>
          writeMigrationCheckpoint(fixture.databasePath, fixture.backupDirectory, {
            ...fixture.checkpoint,
            state: 'restoring',
            recovery,
          }),
      },
    )
    const observation = observeScratchCleanup(fixture)
    const request = { attemptId: fixture.checkpoint.attemptId, resolution: 'retry-source' as const }
    await expect(
      resolveUpgrade(fixture.userData, request, { drizzle: fixture.drizzle }),
    ).resolves.toContain('did not run migrations')
    await expect(
      resolveUpgrade(fixture.userData, request, { drizzle: fixture.drizzle }),
    ).resolves.toContain('already verified')
    expect(observation.remove).not.toHaveBeenCalled()
    expect(observation.candidates.size).toBe(0)
    expect(readMigrationCheckpoint(fixture.databasePath, fixture.backupDirectory)?.state).toBe(
      'resolved-retry-source',
    )
  },
)

it.each(['parent', 'name', 'link'] as const)(
  'refuses a failed %s guard after candidate close without attempting recursive removal',
  async (guard) => {
    const fixture = await scratchCleanupFixture('composite')
    const before = scratchProtectedBytes(fixture)
    const observation = observeScratchCleanup(fixture)
    const dirname = path.dirname
    const basename = path.basename
    const lstat = fs.lstatSync
    let blocked = false
    function isClosedScratch(target: unknown): boolean {
      return observation.closed.some(
        (database) => !database.readonly && dirname(database.name) === target,
      )
    }
    if (guard === 'parent')
      vi.spyOn(path, 'dirname').mockImplementation((target) => {
        if (isClosedScratch(target)) {
          blocked = true
          return fixture.userData
        }
        return dirname(target)
      })
    if (guard === 'name')
      vi.spyOn(path, 'basename').mockImplementation((target, suffix) => {
        if (isClosedScratch(target)) {
          blocked = true
          return 'not-a-reconstruction'
        }
        return basename(target, suffix)
      })
    if (guard === 'link')
      vi.spyOn(fs, 'lstatSync').mockImplementation((target, options) => {
        const result = lstat(target, options)
        if (result && isClosedScratch(target)) {
          blocked = true
          result.isSymbolicLink = () => true
        }
        return result
      })
    await expect(
      resolveUpgrade(
        fixture.userData,
        { attemptId: fixture.checkpoint.attemptId, resolution: 'keep-current' },
        { drizzle: fixture.drizzle },
      ),
    ).rejects.toThrow(
      guard === 'link'
        ? 'Recovery paths must not use links'
        : 'Unexpected temporary validation path',
    )
    expect(blocked).toBe(true)
    expect(observation.remove).not.toHaveBeenCalled()
    expect(observation.current.size).toBe(0)
    expect(observation.backup).not.toHaveBeenCalled()
    expect([...observation.candidates].every((database) => !database.open)).toBe(true)
    vi.restoreAllMocks()
    for (const database of observation.candidates) expect(fs.existsSync(database.name)).toBe(true)
    await assertScratchFailurePreservesProfile(fixture, before)
  },
)

function deferredScratchCleanup() {
  let resolve: (() => void) | undefined
  let reject: ((error: unknown) => void) | undefined
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return {
    promise,
    resolve() {
      assert.ok(resolve)
      resolve()
    },
    reject(error: unknown) {
      assert.ok(reject)
      reject(error)
    },
  }
}

type ScratchResolutionOutcome =
  { status: 'fulfilled'; value: string } | { status: 'rejected'; reason: unknown }

for (const format of ['legacy', 'composite'] as const) {
  it.each(['fulfill', 'Error', 'object', 'undefined'] as const)(
    `keeps ${format} resolution pending before current access until deferred cleanup settles as %s`,
    async (settlement) => {
      const fixture = await scratchCleanupFixture(format)
      const before = scratchProtectedBytes(fixture)
      const originalBackupNames = fs.readdirSync(fixture.backupDirectory).sort()
      const entered = deferredScratchCleanup()
      const release = deferredScratchCleanup()
      const observation = observeScratchCleanup(fixture, {
        wait: { entered: entered.resolve, release: release.promise },
      })
      let settled = false
      const resolver = resolveUpgrade(
        fixture.userData,
        { attemptId: fixture.checkpoint.attemptId, resolution: 'keep-current' },
        { drizzle: fixture.drizzle },
      )
      const outcome: Promise<ScratchResolutionOutcome> = resolver.then(
        (value) => {
          settled = true
          return { status: 'fulfilled', value }
        },
        (reason: unknown) => {
          settled = true
          return { status: 'rejected', reason }
        },
      )
      try {
        const first = await Promise.race([
          entered.promise.then(() => 'entered' as const),
          outcome.then(() => 'settled-before-cleanup' as const),
        ])
        expect(first).toBe('entered')
        await Promise.resolve()
        expect(settled).toBe(false)
        expect(observation.remove).toHaveBeenCalledTimes(1)
        expect(observation.current.size).toBe(0)
        expect(observation.backup).not.toHaveBeenCalled()
        expect(observation.candidates.size).toBe(2)
        expect([...observation.candidates].every((database) => !database.open)).toBe(true)
        expect(scratchProtectedBytes(fixture)).toEqual(before)
        expect(fs.existsSync(path.join(fixture.backupDirectory, 'resolutions'))).toBe(false)
        expect(
          fs
            .readdirSync(fixture.backupDirectory)
            .filter((name) => !name.startsWith('.upgrade-validation-'))
            .sort(),
        ).toEqual(originalBackupNames)
        const scratch = observation.removals[0]
        assert.ok(scratch)
        expect(fs.existsSync(path.join(scratch, 'candidate.sqlite'))).toBe(true)
        const reason =
          settlement === 'Error'
            ? new Error('deferred cleanup failed')
            : settlement === 'object'
              ? { unrelated: 'deferred cleanup failure' }
              : undefined
        if (settlement === 'fulfill') release.resolve()
        else release.reject(reason)
        const result = await outcome
        expect(observation.remove).toHaveBeenCalledTimes(1)
        if (settlement === 'fulfill') {
          expect(result.status).toBe('fulfilled')
          assert.equal(result.status, 'fulfilled')
          assert.ok(result.status === 'fulfilled')
          expect(result.value).toContain('retained')
          expect(fs.existsSync(scratch)).toBe(false)
          expect(observation.current.size).toBeGreaterThan(0)
          expect(observation.backup).toHaveBeenCalledTimes(1)
          expect(
            readMigrationCheckpoint(fixture.databasePath, fixture.backupDirectory)?.state,
          ).toBe('resolved-keep-current')
          expect(fs.existsSync(path.join(fixture.backupDirectory, 'resolutions'))).toBe(true)
          const database = open(fixture.databasePath, true)
          expect(
            database
              .prepare(
                format === 'legacy'
                  ? 'SELECT * FROM custom_records'
                  : 'SELECT title FROM notes ORDER BY id',
              )
              .all(),
          ).toEqual(
            format === 'legacy'
              ? [{ value: 'source' }, { value: 'post-upgrade' }]
              : [{ title: 'migrated' }, { title: 'later user data' }],
          )
          database.close()
        } else {
          expect(result.status).toBe('rejected')
          assert.ok(result.status === 'rejected')
          expect(result.reason).toBe(reason)
          expect(observation.current.size).toBe(0)
          expect(observation.backup).not.toHaveBeenCalled()
          expect(fs.existsSync(path.join(scratch, 'candidate.sqlite'))).toBe(true)
          await assertScratchFailurePreservesProfile(fixture, before)
          expect(observation.current.size).toBe(0)
        }
      } finally {
        release.resolve()
        await outcome
      }
    },
  )
}
