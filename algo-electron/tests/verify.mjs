import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

// Composite verification only: Vitest and Playwright remain the actual test runners.

const projectRoot = process.cwd()
const tmpDir = path.join(projectRoot, 'tmp', 'electron-tests')
const esbuildBin = path.join(projectRoot, 'node_modules', 'esbuild', 'bin', 'esbuild')
const eslintBin = path.join(projectRoot, 'node_modules', 'eslint', 'bin', 'eslint.js')
const tscBin = path.join(projectRoot, 'node_modules', 'typescript', 'bin', 'tsc')
const vitestBin = path.join(projectRoot, 'node_modules', 'vitest', 'vitest.mjs')
const jscpdBin = path.join(projectRoot, 'node_modules', 'jscpd', 'run-jscpd.js')
const electronBin =
  process.platform === 'win32'
    ? path.join(projectRoot, 'node_modules', 'electron', 'dist', 'electron.exe')
    : path.join(projectRoot, 'node_modules', '.bin', 'electron')

const suites = new Set(['core', 'ai', 'db', 'electron', 'coach', 'all'])

const dbVitestFiles = [
  'tests/db/drizzleSchema.test.ts',
  'tests/db/drizzleClient.test.ts',
  'tests/db/drizzleMigrationSafety.test.ts',
  'tests/db/drizzleMigrationValidation.test.ts',
  'tests/db/drizzleMigrationResources.test.ts',
  'tests/db/codeforcesSubmissionIdMigration.test.ts',
  'tests/db/credentialExport.test.ts',
  'tests/db/credentialRepository.test.ts',
  'tests/db/databaseInitialization.test.ts',
  'tests/db/deleteProblem.test.ts',
  'tests/db/dataChangeNotifications.test.ts',
  'tests/db/historicalUpgradePath.test.ts',
  'tests/db/migrationCheckpoint.test.ts',
  'tests/db/migration030.test.ts',
  'tests/shared/legacyTimestamp.test.ts',
  'tests/db/migrateLogging.test.ts',
  'tests/db/notes-file-path-reads.test.ts',
  'tests/db/notes-title-type-writes.test.ts',
  'tests/db/notes-delete-writes.test.ts',
  'tests/db/notes-content-writes.test.ts',
  'tests/db/notes-create-writes.test.ts',
  'tests/db/notes-full-reads.test.ts',
  'tests/db/notes-read-observers.test.ts',
  'tests/db/site-detail-reads.test.ts',
  'tests/db/site-detail-callers.test.ts',
  'tests/db/site-toggle-delete-writes.test.ts',
  'tests/db/site-create-writes.test.ts',
  'tests/db/site-update-writes.test.ts',
  'tests/db/site-list-reads.test.ts',
  'tests/db/omniboxSuggestions.test.ts',
  'tests/db/problemContextMigration.test.ts',
  'tests/db/problemLookup.test.ts',
  'tests/db/problemOverview.test.ts',
  'tests/db/problemReads.test.ts',
  'tests/db/problem-recent.test.ts',
  'tests/db/problemUpsert.test.ts',
  'tests/db/resolve-upgrade.test.ts',
  'tests/db/sqliteMigrationBackup.test.ts',
  'tests/db/siteCredentialMigration.test.ts',
  'tests/db/siteLoginAutofillMigration.test.ts',
  'tests/db/siteCredentialLabelMigration.test.ts',
  'tests/db/statsDate.test.ts',
  'tests/db/stats-basic-reads.test.ts',
  'tests/db/stats-daily-reads.test.ts',
  'tests/db/stats-streak.test.ts',
  'tests/db/stats-insight-lists.test.ts',
  'tests/db/stats-recompute.test.ts',
  'tests/db/stats-recompute-history.test.ts',
  'tests/db/submission-reads.test.ts',
  'tests/db/submission-upsert.test.ts',
  'tests/db/submission-first-ac.test.ts',
  'tests/db/user-script-detail-reads.test.ts',
  'tests/db/user-script-detail-callers.test.ts',
  'tests/db/user-script-list-reads.test.ts',
  'tests/db/user-script-delete.test.ts',
  'tests/db/user-script-create.test.ts',
  'tests/db/user-script-update.test.ts',
  'tests/db/user-script-legacy-claim.test.ts',
  'tests/db/user-script-value-reads.test.ts',
  'tests/db/user-script-value-delete.test.ts',
  'tests/db/user-script-value-set.test.ts',
  'tests/db/user-script-resource-reads.test.ts',
  'tests/db/user-script-resource-delete.test.ts',
  'tests/db/user-script-resource-upsert.test.ts',
  'tests/db/userScriptIdentityRepository.test.ts',
  'tests/db/userScriptIdentityMigration.test.ts',
  'tests/db/userScriptRuntimeMigration.test.ts',
  'tests/db/userScriptRuntimeRepository.test.ts',
  'tests/tracking/orphanProblemVisits.test.ts',
]

function run(command, args, env = {}) {
  console.log(`\n$ ${[command, ...args].join(' ')}`)
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  })

  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`Command failed with status ${result.status}: ${command}`)
  }
}

function bundleTest(testFile, outputName, externals = [], splitting = false) {
  fs.mkdirSync(tmpDir, { recursive: true })
  const outdir = path.join(tmpDir, outputName)
  const outfile = splitting
    ? path.join(outdir, `${path.basename(testFile, path.extname(testFile))}.mjs`)
    : path.join(tmpDir, `${outputName}.mjs`)
  run(process.execPath, [
    esbuildBin,
    testFile,
    '--bundle',
    '--platform=node',
    '--format=esm',
    ...externals.map((external) => `--external:${external}`),
    ...(splitting
      ? ['--splitting', `--outdir=${outdir}`, '--out-extension:.js=.mjs']
      : [`--outfile=${outfile}`]),
  ])
  return outfile
}

function runElectronNodeTest(testFile, outputName) {
  // electron-log 内部 require('electron')，内联进 ESM 包会在启动时抛 dynamic
  // require 错误（app 测试还会被报错弹窗卡死），必须与 better-sqlite3 一样外置。
  const outfile = bundleTest(testFile, outputName, ['better-sqlite3', 'electron', 'electron-log'])
  run(electronBin, [outfile], { ELECTRON_RUN_AS_NODE: '1' })
}

function runElectronAppTest(testFile, outputName) {
  const outfile = bundleTest(testFile, outputName, ['electron', 'electron-log'])
  run(electronBin, [outfile])
}

function runNotesStorageTest() {
  // Split imports keep native/logging initialization after the child's path isolation.
  const outfile = bundleTest(
    path.join('tests', 'electron', 'notes-file-path-storage.test.ts'),
    'notes-file-path-storage',
    ['electron', 'electron-log', 'better-sqlite3'],
    true,
  )
  const ownedRoot = fs.mkdtempSync(path.join(tmpDir, 'notes-storage-'))
  let failed = false
  let primary
  try {
    run(electronBin, [outfile], {
      ELECTRON_RUN_AS_NODE: undefined,
      ALGO_NOTES_TEST_ROOT: ownedRoot,
    })
  } catch (error) {
    failed = true
    primary = error
  }
  // A live Chromium session still owns its files; cleanup belongs after child exit.
  try {
    const target = path.resolve(ownedRoot)
    const parent = fs.realpathSync(tmpDir)
    const actual = fs.realpathSync(target)
    if (
      path.dirname(target) !== path.resolve(tmpDir) ||
      !path.basename(target).startsWith('notes-storage-') ||
      fs.lstatSync(target).isSymbolicLink() ||
      path.dirname(actual) !== parent
    ) {
      throw new Error(`Refusing notes test cleanup outside its owned directory: ${target}`)
    }
    fs.rmSync(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch (error) {
    if (failed) console.error('Notes test cleanup failed; preserving the child failure:', error)
    else {
      failed = true
      primary = error
    }
  }
  if (failed) throw primary
}

function bundleElectronPreload(testFile, outputName) {
  const outfile = path.join(tmpDir, `${outputName}.cjs`)
  fs.mkdirSync(tmpDir, { recursive: true })
  run(process.execPath, [
    esbuildBin,
    testFile,
    '--bundle',
    '--platform=node',
    '--format=cjs',
    '--external:electron',
    `--outfile=${outfile}`,
  ])
  return outfile
}

function runVitest(files = [], coverage = false) {
  run(process.execPath, [vitestBin, 'run', ...(coverage ? ['--coverage'] : []), ...files])
}

function runTypecheck() {
  run(process.execPath, [tscBin, '--noEmit'])
  // tests/ 不在 tsconfig.json 的 include 里（那份只收 src 与 electron），
  // 所以测试从来没被 tsc 看过一眼——补上 tsconfig.tests.json 时一次性报出 129 个错，
  // 其中包括替身缺 send() 导致主进程→渲染进程推送在每次测试里都静默失败这种真缺陷。
  // 必须挂在门里：不挂的话新写的测试又会慢慢漂回去，和当年手工维护的 15 个文件名单一个下场。
  run(process.execPath, [tscBin, '-p', 'tsconfig.tests.json', '--noEmit'])
}

function runLint() {
  run(process.execPath, [
    eslintBin,
    '.',
    '--report-unused-disable-directives',
    '--max-warnings',
    '0',
  ])
}

function runArchitecture() {
  run(process.execPath, [path.join('tests', 'architecture', 'check-architecture.mjs')])
}

function runSecurity() {
  run(process.execPath, [path.join('tests', 'security', 'check-sensitive-files.mjs')])
}

function runJscpd() {
  // 扫描范围 electron + src 固定在调用点而非 .jscpd.json（prd.md R7：门只看生产代码，
  // tests/ 与根级配置文件不进来）；.jscpd.json 持有 threshold/format/ignore/output/reporters。
  // v5（Rust 内核）默认 reporters 只有 console，output 会落空，补 json 才有报告进 tmp/jscpd。
  // 重复率超过 threshold 时 jscpd 以退出码 1 结束，run() 抛错让整套红——门必须能拦住提交。
  // 基线 2026-10-31 实测 2.00%（382 文件 / 62,669 行 / 92 克隆），门 3%。
  run(process.execPath, [jscpdBin, 'electron', 'src', '--no-tips'])
}

function runDocs() {
  run(process.execPath, [path.join('tests', 'docs', 'check-docs.mjs')])
}

function runPackaging() {
  run(process.execPath, [path.join('tests', 'packaging', 'check-packaging.mjs')])
}

function runPerformance() {
  run(process.execPath, [path.join('tests', 'performance', 'checkRendererBundle.mjs')])
}

function runAiElectronTests() {
  runElectronNodeTest(path.join('tests', 'ai', 'traceability.test.ts'), 'ai-traceability')
}

function runDbElectronTests() {
  runElectronNodeTest(path.join('tests', 'db', 'backupImport.test.ts'), 'db-backupImport')
  runElectronNodeTest(path.join('tests', 'db', 'migrationSafety.test.ts'), 'db-migrationSafety')
  runElectronNodeTest(
    path.join('tests', 'db', 'migrationInterruption.test.ts'),
    'db-migrationInterruption',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'drizzleMigrationInterruption.test.ts'),
    'db-drizzleMigrationInterruption',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'recovery-scratch-cleanup-native.test.ts'),
    'db-recovery-scratch-cleanup-native',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'dailyStatsPerformance.test.ts'),
    'db-dailyStatsPerformance',
  )
  runElectronNodeTest(path.join('tests', 'db', 'repositories.test.ts'), 'db-repositories')
  runElectronNodeTest(path.join('tests', 'db', 'site-detail-native.test.ts'), 'db-site-detail')
  runElectronNodeTest(
    path.join('tests', 'db', 'site-toggle-delete-native.test.ts'),
    'db-site-toggle-delete',
  )
  runElectronNodeTest(path.join('tests', 'db', 'site-create-native.test.ts'), 'db-site-create')
  runElectronNodeTest(path.join('tests', 'db', 'site-update-native.test.ts'), 'db-site-update')
  runElectronNodeTest(path.join('tests', 'db', 'site-list-native.test.ts'), 'db-site-list')
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-detail-native.test.ts'),
    'db-user-script-detail',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-list-native.test.ts'),
    'db-user-script-list',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-delete-native.test.ts'),
    'db-user-script-delete',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-create-native.test.ts'),
    'db-user-script-create',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-update-native.test.ts'),
    'db-user-script-update',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-legacy-claim-native.test.ts'),
    'db-user-script-legacy-claim',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-value-reads-native.test.ts'),
    'db-user-script-value-reads',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-value-delete-native.test.ts'),
    'db-user-script-value-delete',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-value-set-native.test.ts'),
    'db-user-script-value-set',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-resource-reads-native.test.ts'),
    'db-user-script-resource-reads',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-resource-delete-native.test.ts'),
    'db-user-script-resource-delete',
  )
  runElectronNodeTest(
    path.join('tests', 'db', 'user-script-resource-upsert-native.test.ts'),
    'db-user-script-resource-upsert',
  )
  runNotesStorageTest()
}

function runCoachElectronTests() {
  runElectronAppTest(path.join('tests', 'coach', 'llmConfigStore.test.ts'), 'coach-llmConfigStore')
}

function runStartupSmoke() {
  const outfile = bundleTest(
    path.join('tests', 'electron', 'startupSmoke.test.ts'),
    'electron-startupSmoke',
  )
  run(process.execPath, [outfile])
}

function runUserScriptRuntimeSmoke() {
  const userscriptPreload = bundleElectronPreload(
    path.join('electron', 'scripts', 'userscriptBootstrapPreload.ts'),
    'userscript-runtime-preload',
  )
  const ordinaryPreload = bundleElectronPreload(
    path.join('tests', 'electron', 'fixtures', 'userScriptRuntimeOrdinaryPreload.ts'),
    'userscript-runtime-ordinary-preload',
  )
  const outfile = bundleTest(
    path.join('tests', 'electron', 'userScriptRuntimeSmoke.test.ts'),
    'electron-userscript-runtime-smoke',
    ['electron', 'electron-log'],
  )
  run(electronBin, [outfile], {
    ALGO_USERSCRIPT_SMOKE_PRELOAD: userscriptPreload,
    ALGO_USERSCRIPT_SMOKE_ORDINARY_PRELOAD: ordinaryPreload,
    ELECTRON_DISABLE_SECURITY_WARNINGS: 'true',
  })
  const nullableListOutfile = bundleTest(
    path.join('tests', 'electron', 'user-script-list-runtime-smoke.test.ts'),
    'electron-user-script-list-runtime-smoke',
    ['electron', 'electron-log', 'better-sqlite3'],
    true,
  )
  run(electronBin, [nullableListOutfile], {
    ELECTRON_RUN_AS_NODE: undefined,
    ALGO_USERSCRIPT_SMOKE_PRELOAD: userscriptPreload,
    ALGO_USERSCRIPT_SMOKE_ORDINARY_PRELOAD: ordinaryPreload,
    ELECTRON_DISABLE_SECURITY_WARNINGS: 'true',
  })
}

function runOjSubmissionBridgeSmoke() {
  const ojPreload = bundleElectronPreload(
    path.join('electron', 'browser', 'ojPreload.ts'),
    'oj-bridge-preload',
  )
  const outfile = bundleTest(
    path.join('tests', 'electron', 'ojSubmissionBridgeSmoke.test.ts'),
    'electron-oj-submission-bridge-smoke',
    ['electron', 'electron-log'],
  )
  run(electronBin, [outfile], {
    ALGO_OJ_BRIDGE_SMOKE_PRELOAD: ojPreload,
    ELECTRON_DISABLE_SECURITY_WARNINGS: 'true',
  })
}

function runUiTests() {
  run(process.execPath, [path.join('tests', 'ui', 'runPlaywright.mjs')])
}

function runCoreSuite() {
  runTypecheck()
  runLint()
  runArchitecture()
  runSecurity()
  runJscpd()
  // 不传文件名单：core 是每块改动的准入门，漏掉哪个目录就等于那个目录的改动没人验。
  // 曾经手工列过 15 个入口，实际只覆盖 103/150 个文件——tests/adapters、
  // tests/submissions、tests/shared、tests/diagnostics、tests/shortcuts、
  // tests/tracking 与 4 个 tests/security 文件一直在名单外，加进来才发现漏了。
  // 代价是墙钟从 9.9s 到 11.3s（实测），不足以换"门是假的"。
  // 真实 Electron 文件由 vitest.config.ts 的 exclude 挡掉，各自有专属 suite。
  runVitest()
}

function runAiSuite() {
  runVitest(['tests/ai/recommendationRules.test.ts'])
  runAiElectronTests()
}

function runDbSuite() {
  runVitest(dbVitestFiles)
  runDbElectronTests()
}

function runCoachSuite() {
  runVitest(['tests/coach'])
  runCoachElectronTests()
}

function runAllSuite() {
  runTypecheck()
  runLint()
  runArchitecture()
  runSecurity()
  runJscpd()
  runVitest([], true)
  runAiElectronTests()
  runDbElectronTests()
  runCoachElectronTests()
  runDocs()
  runPackaging()
  runPerformance()
  runStartupSmoke()
  runUserScriptRuntimeSmoke()
  runOjSubmissionBridgeSmoke()
  runUiTests()
}

function runSuite(suite) {
  switch (suite) {
    case 'core':
      runCoreSuite()
      break
    case 'ai':
      runAiSuite()
      break
    case 'db':
      runDbSuite()
      break
    case 'electron':
      runStartupSmoke()
      runUserScriptRuntimeSmoke()
      runOjSubmissionBridgeSmoke()
      break
    case 'coach':
      runCoachSuite()
      break
    case 'all':
      runAllSuite()
      break
  }
}

const requestedSuite = process.argv[2] ?? 'core'
if (!suites.has(requestedSuite)) {
  console.error(`Unknown verification suite: ${requestedSuite}`)
  console.error(`Available suites: ${Array.from(suites).join(', ')}`)
  process.exitCode = 1
} else {
  try {
    runSuite(requestedSuite)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
