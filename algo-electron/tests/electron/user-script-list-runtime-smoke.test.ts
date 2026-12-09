import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'node:http'
import { app, BrowserWindow, session } from 'electron'

// Bundle with ESM splitting: indirect external imports must follow path isolation.
const root = path.resolve('tmp', 'user-script-list-runtime-smoke')
function noLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) assert.equal(fs.lstatSync(current).isSymbolicLink(), false)
    if (current === path.dirname(current)) return
  }
}
function requiredEnvironment(name: string): string {
  const value = process.env[name]
  assert.ok(value && path.isAbsolute(value), `Expected absolute ${name}`)
  return value
}
assert.equal(process.env.ELECTRON_RUN_AS_NODE, undefined)
assert.equal(app.isReady(), false)
noLinks(root)
fs.mkdirSync(root, { recursive: true })
const run = fs.mkdtempSync(path.join(root, 'case-'))
noLinks(run)
assert.equal(path.dirname(fs.realpathSync.native(run)), fs.realpathSync.native(root))
const sessionPath = path.join(run, 'session')
const logsPath = path.join(run, 'logs')
fs.mkdirSync(sessionPath)
fs.mkdirSync(logsPath)
app.setPath('userData', run)
app.setPath('sessionData', sessionPath)
app.setAppLogsPath(logsPath)
app.commandLine.appendSwitch('disable-gpu')
const preloadPath = requiredEnvironment('ALGO_USERSCRIPT_SMOKE_PRELOAD')
const ordinaryPreloadPath = requiredEnvironment('ALGO_USERSCRIPT_SMOKE_ORDINARY_PRELOAD')
const connection = await import('../../electron/db/connection')
const { UserScriptService } = await import('../../electron/scripts/UserScriptService')
const { UserScriptRuntime } = await import('../../electron/scripts/UserScriptRuntime')
const { installUserScriptRuntimeBridge } =
  await import('../../electron/scripts/userScriptRuntimeBridge')
const { registerOjWebContents, resetTrustedSenderRegistry } =
  await import('../../electron/ipc/trustedSender')
const { createScript, getEnabledScripts } =
  await import('../../electron/db/repositories/userScriptRepository')
const { listUserScriptValues, setUserScriptValue } =
  await import('../../electron/db/repositories/userScriptRuntimeRepository')
const { buildUserScriptMainWorldRuntime } =
  await import('../../electron/scripts/userScriptMainWorldRuntime')

async function waitFor(predicate: () => Promise<boolean> | boolean): Promise<void> {
  const deadline = Date.now() + 5_000
  while (Date.now() < deadline) {
    if (await predicate()) return
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error('Timed out waiting for mixed user-script execution/GM persistence')
}

async function runSmoke(): Promise<void> {
  await app.whenReady()
  const db = connection.initDbAtPath(path.join(run, 'scripts.sqlite'))
  const server = createServer((_request, response) => {
    response.setHeader('content-type', 'text/html; charset=utf-8')
    response.setHeader('content-security-policy', "default-src 'self'; script-src 'self'")
    response.end(
      '<!doctype html><html><head><meta charset="utf-8"></head><body>mixed scripts</body></html>',
    )
  })
  const origin = await new Promise<string>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      assert.ok(address && typeof address !== 'string')
      resolve(`http://127.0.0.1:${address.port}`)
    })
  })
  const ids = ['anonymous-one', 'valid', 'anonymous-two'].map((name) =>
    createScript({
      name,
      identity_name: name,
      namespace: `test:${name}`,
      description: null,
      version: '1',
      // @match host tokens omit ports; the matcher accepts any URL port.
      match_urls_json: '["http://127.0.0.1/*"]',
      code:
        name === 'valid'
          ? 'globalThis.__listValid = GM_getValue("seed", 0); GM_setValue("proof", 42)'
          : 'globalThis.__listAnonymousRan = true',
      file_path: null,
      site_ids_json: '[]',
      enabled: true,
      grant_json: '["GM_getValue","GM_setValue"]',
      run_at: 'document-start',
    }),
  )
  const validId = ids[1]
  assert.ok(validId)
  db.prepare('UPDATE user_scripts SET id=NULL WHERE id=? OR id=?').run(ids[0], ids[2])
  setUserScriptValue(validId, 'seed', 7)
  const service = new UserScriptService()
  const runtime = new UserScriptRuntime({ userScriptService: service })
  runtime.refresh()
  assert.equal(getEnabledScripts().length, 3)
  assert.equal(service.getEnabledScriptsSnapshot().filter((row) => row.id === null).length, 2)
  assert.deepEqual(
    runtime.getCatalogSnapshot().scripts.map((row) => row.id),
    [validId],
  )
  assert.deepEqual(
    runtime.getNavigationSnapshot(`${origin}/`, true).scripts.map((row) => row.id),
    [validId],
  )
  assert.throws(() => Reflect.apply(runtime.setValue, runtime, [null, 'proof', 1]), /not enabled/)
  assert.throws(
    () =>
      Reflect.apply(buildUserScriptMainWorldRuntime, undefined, [
        {
          handshakeId: 'diagnostic',
          targetOrigin: origin,
          generation: 1,
          scripts: [{ id: null, name: 'old-null', grants: [], source: '' }],
        },
      ]),
    /script.id must be/,
  )

  const smokeSession = session.fromPartition(`user-script-list-${process.pid}`)
  const catalogPreloadPath = path.join(run, 'compiled-catalog.mjs')
  const bridge = installUserScriptRuntimeBridge({
    runtime,
    session: smokeSession,
    preloadPath,
    catalogPreloadPath,
    allowInsecureLocalhost: true,
  })
  const window = new BrowserWindow({
    show: false,
    webPreferences: {
      session: smokeSession,
      preload: ordinaryPreloadPath,
      contextIsolation: true,
      sandbox: false,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  })
  registerOjWebContents(window.webContents)
  try {
    await window.loadURL(`${origin}/`)
    await waitFor(() => window.webContents.executeJavaScript('globalThis.__listValid === 7'))
    await waitFor(() =>
      listUserScriptValues(validId).some((row) => row.value_key === 'proof' && row.value === 42),
    )
    assert.equal(
      await window.webContents.executeJavaScript('globalThis.__listAnonymousRan === undefined'),
      true,
    )
    assert.equal(
      db.prepare('SELECT * FROM user_script_values WHERE script_id IS NULL').all().length,
      0,
    )
    assert.deepEqual(runtime.getNavigationSnapshot(`${origin}/`, true).scripts[0].values, [
      ['seed', 7],
      ['proof', 42],
    ])
    console.log(
      '[PASS] Nullable list rows remain cached; valid sibling executes through actual service/runtime/catalog/bridge and persists GM value',
    )
  } finally {
    bridge.dispose()
    if (!window.isDestroyed()) window.destroy()
    resetTrustedSenderRegistry()
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
    connection.closeDb()
  }
}
const watchdog = setTimeout(() => {
  console.error(`[FAIL] mixed-list runtime smoke watchdog; evidence ${run}`)
  app.exit(1)
}, 30_000)
void runSmoke().then(
  () => {
    clearTimeout(watchdog)
    console.log(`[EVIDENCE] Isolated mixed-list runtime fixture retained: ${run}`)
    app.exit(0)
  },
  (error: unknown) => {
    clearTimeout(watchdog)
    console.error('[FAIL] mixed-list runtime smoke', error, run)
    connection.closeDb()
    app.exit(1)
  },
)
