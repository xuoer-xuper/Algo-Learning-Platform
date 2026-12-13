import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline'
import timers from 'node:timers'
import { setTimeout as delay } from 'node:timers/promises'

const PACKAGE = path.resolve(process.cwd())
const ROOT = path.join(PACKAGE, 'tmp', 'recovery-scratch-native')
const HELPER = path.join(PACKAGE, 'tests', 'db', 'recovery-scratch-lock.ps1')
const OPTIONS = { recursive: true, maxRetries: 3, retryDelay: 100 } as const
const RETRYABLE_CODES = new Set(['EBUSY', 'EMFILE', 'ENFILE', 'ENOTEMPTY', 'EPERM'])

interface LockEvent {
  event: string
  reason: string
  sequence: number
  pid: number
  utc: string
  elapsedTicks: string
  tickFrequency: string
  handleOpen: boolean
}

interface Invocation {
  name: string
  options: fs.RmOptions
  releaseOnRetry: boolean
  errorEvents: number[]
  retryEvents: number[]
  successEvents: number[]
  releaseEvent?: number
  fulfilledEvent?: number
}

type Outcome = { status: 'fulfilled' } | { status: 'rejected'; reason: unknown }

function assertNoLinks(target: string): void {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (fs.existsSync(current)) {
      assert.equal(fs.lstatSync(current).isSymbolicLink(), false, `Linked path: ${current}`)
    }
    if (current === path.dirname(current)) return
  }
}

function assertOwned(run: string): void {
  assert.equal(path.dirname(path.resolve(run)), ROOT)
  assert.match(path.basename(run), /^case-[A-Za-z0-9]+$/)
  assertNoLinks(run)
  assert.equal(path.dirname(fs.realpathSync.native(run)), fs.realpathSync.native(ROOT))
  assert.equal(
    path.dirname(fs.realpathSync.native(ROOT)),
    fs.realpathSync.native(path.join(PACKAGE, 'tmp')),
  )
}

function assertScratch(run: string): string {
  assertOwned(run)
  const scratch = path.join(run, 'scratch')
  assertNoLinks(scratch)
  assert.equal(path.dirname(fs.realpathSync.native(scratch)), fs.realpathSync.native(run))
  for (const name of fs.readdirSync(scratch)) {
    assert.equal(name, 'zz-held.txt', `Unexpected scratch entry: ${name}`)
    const entry = fs.lstatSync(path.join(scratch, name))
    assert.equal(entry.isSymbolicLink(), false)
    assert.equal(entry.isFile(), true)
  }
  return scratch
}

function errorData(error: unknown) {
  if (!(error instanceof Error)) return { thrown: String(error) }
  const native = error as NodeJS.ErrnoException
  return {
    name: error.name,
    message: error.message,
    code: native.code,
    errno: native.errno,
    syscall: native.syscall,
    path: native.path,
  }
}

async function main(): Promise<void> {
  assert.ok(process.versions.electron, 'Run this test under actual Electron RUN_AS_NODE')
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1')
  if (process.platform !== 'win32') {
    console.log(
      `[SKIP] Windows no-delete handle controls are not applicable on ${process.platform}; no retry evidence claimed`,
    )
    return
  }
  assert.equal(path.basename(PACKAGE), 'algo-electron')
  assertNoLinks(ROOT)
  assertNoLinks(HELPER)
  fs.mkdirSync(ROOT, { recursive: true })
  const run = fs.mkdtempSync(path.join(ROOT, 'case-'))
  assertOwned(run)
  const scratch = path.join(run, 'scratch')
  const heldFile = path.join(scratch, 'zz-held.txt')
  fs.mkdirSync(scratch)
  fs.writeFileSync(heldFile, 'disposable held file', { flag: 'wx' })
  const events: Array<Record<string, unknown>> = []
  const holderEvents: LockEvent[] = []
  const attempts: Array<Record<string, unknown>> = []
  const record = (event: string, detail: Record<string, unknown> = {}) => {
    const sequence = events.length + 1
    events.push({
      event,
      sequence,
      pid: process.pid,
      utc: new Date().toISOString(),
      monotonicNs: process.hrtime.bigint().toString(),
      ...detail,
    })
    return sequence
  }
  const systemRoot = process.env.SystemRoot
  assert.ok(systemRoot, 'Windows SystemRoot is required')
  const powershell = path.join(
    systemRoot,
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  )
  const child = spawn(
    powershell,
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', HELPER, '-RunDirectory', run],
    {
      cwd: PACKAGE,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  let stderr = ''
  let stdout = ''
  let childError: Error | undefined
  let closed = false
  let exit: { code: number | null; signal: NodeJS.Signals | null } | undefined
  child.once('error', (error) => {
    childError = error
  })
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString()
  })
  const lines = createInterface({ input: child.stdout })
  lines.on('line', (line) => {
    stdout += `${line}\n`
    try {
      const value: unknown = JSON.parse(line)
      assert.ok(
        value && typeof value === 'object' && 'event' in value && typeof value.event === 'string',
      )
      const entry = value as LockEvent
      holderEvents.push(entry)
      record('holder-event-observed', { holder: entry })
    } catch (error) {
      childError = error instanceof Error ? error : new Error(String(error))
    }
  })
  const completion = new Promise<void>((resolve) => {
    child.once('close', (code, signal) => {
      closed = true
      exit = { code, signal }
      record('holder-closed', { code, signal })
      resolve()
    })
  })
  const waitFor = async (condition: () => boolean, description: string) => {
    const deadline = Date.now() + 15_000
    while (!condition()) {
      if (childError) throw childError
      assert.equal(closed, false, `Holder exited while waiting for ${description}: ${stderr}`)
      assert.ok(Date.now() < deadline, `Deadline waiting for ${description}: ${stderr}`)
      await delay(5)
    }
  }
  let active: Invocation | undefined
  let callbackContext: { invocation: Invocation; errorEvent: number } | undefined
  let observerError: unknown
  let observerFailed = false
  const observe = (runObservation: () => void) => {
    try {
      runObservation()
    } catch (error) {
      if (!observerFailed) observerError = error
      observerFailed = true
    }
  }
  const isHeldPath = (value: unknown) => {
    const text = Buffer.isBuffer(value) ? value.toString() : value
    return (
      typeof text === 'string' &&
      path.isAbsolute(text) &&
      path.toNamespacedPath(text).toLowerCase() === path.toNamespacedPath(heldFile).toLowerCase()
    )
  }
  const originalUnlink = fs.unlink
  const originalSetTimeout = timers.setTimeout
  // Install before fs.promises.rm lazily captures rimraf's fs/timers functions.
  // Proxies forward native calls and callback results once, without changing their scheduling.
  fs.unlink = new Proxy(originalUnlink, {
    apply(target, receiver, args: unknown[]) {
      const invocation = active
      const callback = args[1]
      if (!invocation || !isHeldPath(args[0]) || typeof callback !== 'function') {
        return Reflect.apply(target, receiver, args)
      }
      const observedCallback = new Proxy(callback, {
        apply(callbackTarget, callbackReceiver, values: unknown[]) {
          let errorEvent: number | undefined
          observe(() => {
            const error = values[0]
            if (
              error instanceof Error &&
              RETRYABLE_CODES.has((error as NodeJS.ErrnoException).code ?? '')
            ) {
              errorEvent = record('held-unlink-native-error', {
                name: invocation.name,
                error: errorData(error),
              })
              invocation.errorEvents.push(errorEvent)
            } else if (error === null || error === undefined) {
              invocation.successEvents.push(
                record('held-unlink-native-success', { name: invocation.name }),
              )
            }
          })
          const previous = callbackContext
          callbackContext = errorEvent === undefined ? undefined : { invocation, errorEvent }
          try {
            return Reflect.apply(callbackTarget, callbackReceiver, values)
          } finally {
            callbackContext = previous
          }
        },
      })
      return Reflect.apply(target, receiver, [args[0], observedCallback, ...args.slice(2)])
    },
  })
  timers.setTimeout = new Proxy(originalSetTimeout, {
    apply(target, receiver, args: unknown[]) {
      // Delegate before signaling: the actual native retry must already be scheduled.
      const result = Reflect.apply(target, receiver, args)
      observe(() => {
        const context = callbackContext
        const options = args[3]
        if (
          !context ||
          context.invocation !== active ||
          !isHeldPath(args[2]) ||
          typeof args[0] !== 'function' ||
          args[0].name !== '_rimraf' ||
          args.length !== 5 ||
          typeof args[4] !== 'function' ||
          !options ||
          typeof options !== 'object' ||
          !('recursive' in options) ||
          options.recursive !== true ||
          !('maxRetries' in options) ||
          options.maxRetries !== context.invocation.options.maxRetries ||
          !('retryDelay' in options) ||
          options.retryDelay !== 100
        )
          return
        const invocation = context.invocation
        const event = record('held-native-retry-scheduled', {
          name: invocation.name,
          delay: args[1],
          errorEvent: context.errorEvent,
          pathKind: Buffer.isBuffer(args[2]) ? 'buffer' : 'string',
          options,
        })
        invocation.retryEvents.push(event)
        if (args[1] !== 100 || !invocation.releaseOnRetry || invocation.releaseEvent !== undefined)
          return
        assertOwned(run)
        fs.writeFileSync(
          path.join(run, 'retry-release'),
          'release after actual held-path native retry schedule',
          { flag: 'wx' },
        )
        invocation.releaseEvent = record('external-release-signaled', {
          name: invocation.name,
          retryEvent: event,
        })
      })
      return result
    },
  })
  const remove = async (name: string, options: fs.RmOptions, releaseOnRetry = false) => {
    const target = assertScratch(run)
    const invocation: Invocation = {
      name,
      options,
      releaseOnRetry,
      errorEvents: [],
      retryEvents: [],
      successEvents: [],
    }
    assert.equal(active, undefined)
    active = invocation
    record('native-start', { name, options })
    const start = process.hrtime.bigint()
    let outcome: Outcome
    try {
      await fs.promises.rm(target, options)
      outcome = { status: 'fulfilled' }
      invocation.fulfilledEvent = record('native-fulfilled', { name })
    } catch (error) {
      outcome = { status: 'rejected', reason: error }
      record('native-rejected', { name, error: errorData(error) })
    } finally {
      active = undefined
    }
    const result = {
      name,
      options,
      elapsedNs: (process.hrtime.bigint() - start).toString(),
      status: outcome.status,
      error: outcome.status === 'fulfilled' ? null : errorData(outcome.reason),
      scratchExists: fs.existsSync(target),
      observation: invocation,
    }
    attempts.push(result)
    record('native-return', result)
    if (observerFailed) throw observerError
    return { outcome, invocation }
  }
  const assertHeldFailure = (result: Awaited<ReturnType<typeof remove>>) => {
    assert.equal(
      result.outcome.status,
      'rejected',
      'A continuously held handle must fail native removal',
    )
    if (result.outcome.status !== 'rejected') throw new Error('Expected native rejection')
    assert.ok(result.outcome.reason instanceof Error)
    assert.ok(
      RETRYABLE_CODES.has((result.outcome.reason as NodeJS.ErrnoException).code ?? ''),
      JSON.stringify(errorData(result.outcome.reason)),
    )
    assert.ok(
      result.invocation.errorEvents.length > 0,
      'A genuine held-file unlink error must be observed',
    )
    assert.equal(result.invocation.successEvents.length, 0)
    assert.equal(result.invocation.releaseEvent, undefined)
    assert.equal(fs.existsSync(path.join(run, 'retry-release')), false)
    assert.equal(fs.existsSync(heldFile), true)
    assert.equal(
      holderEvents.some((event) => event.event === 'released'),
      false,
    )
    assert.equal(closed, false)
  }
  let passed = false
  try {
    await waitFor(() => holderEvents.some((event) => event.event === 'ready'), 'held handle')
    const ready = holderEvents.find((event) => event.event === 'ready')
    assert.equal(ready?.handleOpen, true)
    assert.equal(ready?.pid, child.pid)
    const negative = await remove('no-retries-held', {
      recursive: true,
      maxRetries: 0,
      retryDelay: 100,
    })
    assertHeldFailure(negative)
    assert.equal(
      negative.invocation.retryEvents.length,
      0,
      'Zero configured retries must not schedule a matching timer',
    )

    const sustained = await remove('three-retries-held', OPTIONS)
    assertHeldFailure(sustained)
    assert.ok(
      sustained.invocation.retryEvents.length > 0,
      'Persistent control must enter actual configured native retry scheduling',
    )

    fs.writeFileSync(
      path.join(run, 'arm'),
      'release only after actual held-path native retry schedule',
      {
        flag: 'wx',
      },
    )
    await waitFor(
      () => holderEvents.some((event) => event.event === 'armed'),
      'armed retry-release observer',
    )
    const transient = await remove('three-retries-external-release', OPTIONS, true)
    await waitFor(
      () => holderEvents.some((event) => event.event === 'released'),
      'external release',
    )
    await waitFor(() => closed, 'holder exit')
    await completion
    if (childError) throw childError
    assert.deepEqual(exit, { code: 0, signal: null }, stderr)
    assert.equal(holderEvents.filter((event) => event.event === 'ready').length, 1)
    assert.equal(holderEvents.filter((event) => event.event === 'released').length, 1)
    assert.ok(holderEvents.every((event) => event.pid === child.pid))
    const observed = holderEvents.find((event) => event.event === 'retry-release-observed')
    const released = holderEvents.find((event) => event.event === 'released')
    assert.equal(observed?.handleOpen, true)
    assert.equal(released?.reason, 'actual-native-retry-scheduled')
    assert.equal(released?.handleOpen, false)
    assert.ok(observed && released && observed.sequence < released.sequence)
    if (transient.outcome.status === 'rejected') throw transient.outcome.reason
    const observation = transient.invocation
    assert.ok(observation.errorEvents.length > 0)
    assert.ok(observation.retryEvents.length > 0)
    assert.ok(observation.releaseEvent !== undefined)
    assert.ok(observation.successEvents.length > 0)
    assert.ok(observation.fulfilledEvent !== undefined)
    assert.ok(observation.errorEvents[0] < observation.retryEvents[0])
    assert.ok(observation.retryEvents[0] < observation.releaseEvent)
    assert.ok(observation.releaseEvent < observation.successEvents[0])
    assert.ok(observation.successEvents[0] < observation.fulfilledEvent)
    assert.equal(fs.existsSync(scratch), false)
    record('passed')
    passed = true
    console.log(
      '[PASS] Actual Windows awaited native cleanup: held zero-retry failure, held three-retry final failure, genuine scheduled retry with external release and real unlink success',
    )
  } catch (error) {
    record('failed', { error: errorData(error) })
    process.exitCode = 1
    console.error(`[FAIL] Native recovery scratch controls; evidence preserved at ${run}`)
    console.error(error)
  } finally {
    // All native removal Promises/callbacks have completed before restoring observers.
    fs.unlink = originalUnlink
    timers.setTimeout = originalSetTimeout
    if (!closed) {
      assertOwned(run)
      fs.writeFileSync(path.join(run, 'release'), 'close only this test handle', { flag: 'wx' })
      const timer = setTimeout(() => {
        if (!closed) child.kill('SIGKILL')
      }, 10_000)
      await completion
      clearTimeout(timer)
    }
    lines.close()
    assertOwned(run)
    fs.writeFileSync(
      path.join(run, 'evidence.json'),
      JSON.stringify(
        {
          passed,
          mechanism: 'fs.promises.rm with transparent fs.unlink and timers.setTimeout observers',
          runtime: {
            electron: process.versions.electron,
            node: process.versions.node,
            uv: process.versions.uv,
            platform: process.platform,
            arch: process.arch,
            executable: process.execPath,
          },
          limitation:
            'Observers delegate originals once with unchanged native callback values/timer arguments and return values. Held error -> actual matching native100ms schedule -> only release signal -> real held-file unlink success -> awaited fulfillment is causal; pipe delivery and process-local clocks are not cross-process ordering evidence. No total OS-attempt count or global retry-time bound is claimed; controlled lock errno is not original ENOTEMPTY reproduction.',
          attempts,
          holderEvents,
          events,
          exit,
          stderr,
          stdout,
        },
        null,
        2,
      ) + '\n',
      { flag: 'wx' },
    )
    console.log(`[EVIDENCE] ${path.join(run, 'evidence.json')}`)
  }
}

await main()
