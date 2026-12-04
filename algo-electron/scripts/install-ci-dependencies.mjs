import { spawn } from 'node:child_process'
import path from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

const MAX_ATTEMPTS = 3
const MAX_OUTPUT_TAIL = 64 * 1024

function isNativeDownloadConnectTimeout(output) {
  const text = stripVTControlCharacters(output)
  // node-gyp's Undici RetryAgent omits this error from its default retry list.
  // Match the root postinstall failure, not arbitrary warnings or compiler errors.
  return (
    /^\s*\. postinstall: ConnectTimeoutError: Connect Timeout Error\b/m.test(text) &&
    /^\s*\. postinstall:\s+code: ['"]UND_ERR_CONNECT_TIMEOUT['"]/m.test(text) &&
    /^\s*\. postinstall:.*node-gyp failed to rebuild\b/m.test(text)
  )
}

export function runInstallAttempt(cwd) {
  return new Promise((resolve, reject) => {
    // Windows must run the pnpm shim through cmd. The command is a fixed literal;
    // neither checkout paths nor caller input are interpolated into shell text.
    const child =
      process.platform === 'win32'
        ? spawn(
            process.env.ComSpec || 'cmd.exe',
            ['/d', '/s', '/c', 'pnpm install --frozen-lockfile'],
            {
              cwd,
              windowsHide: true,
              stdio: ['inherit', 'pipe', 'pipe'],
            },
          )
        : spawn('pnpm', ['install', '--frozen-lockfile'], {
            cwd,
            stdio: ['inherit', 'pipe', 'pipe'],
          })
    let output = ''
    const forward = (stream, destination) => {
      stream.setEncoding('utf8')
      stream.on('data', (chunk) => {
        destination.write(chunk)
        output = (output + chunk).slice(-MAX_OUTPUT_TAIL)
      })
    }
    forward(child.stdout, process.stdout)
    forward(child.stderr, process.stderr)
    child.on('error', reject)
    child.on('close', (status, signal) => {
      if (signal) {
        reject(new Error(`Dependency installation interrupted by ${signal}`))
      } else resolve({ status: status ?? 1, output })
    })
  })
}

export async function installCiDependencies({
  cwd = process.cwd(),
  attempt = runInstallAttempt,
  wait = setTimeout,
  log = console.log,
} = {}) {
  for (let number = 1; number <= MAX_ATTEMPTS; number += 1) {
    log(`[ci-install] pnpm install --frozen-lockfile (attempt ${number}/${MAX_ATTEMPTS})`)
    const result = await attempt(cwd)
    if (result.status === 0) return 0
    if (number === MAX_ATTEMPTS || !isNativeDownloadConnectTimeout(result.output)) {
      log(`[ci-install] Installation failed with exit ${result.status}; no further attempts.`)
      return result.status
    }
    const delay = number * 1000
    log(`[ci-install] Native header connection timed out; retrying installation in ${delay}ms.`)
    await wait(delay)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  installCiDependencies().then(
    (status) => {
      process.exitCode = status
    },
    (error) => {
      console.error(error)
      process.exitCode = 1
    },
  )
}
