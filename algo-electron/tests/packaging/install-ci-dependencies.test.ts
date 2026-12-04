import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { afterEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error The install entrypoint is runtime JavaScript with no dependency prerequisites.
import { installCiDependencies } from '../../scripts/install-ci-dependencies.mjs'

const connectTimeout = [
  '. postinstall: ConnectTimeoutError: Connect Timeout Error (timeout: 10000ms)',
  ". postinstall:   code: 'UND_ERR_CONNECT_TIMEOUT',",
  ". postinstall:   ⨯ node-gyp failed to rebuild 'synthetic/better-sqlite3'",
  '. postinstall: Failed',
].join('\n')
const testRoot = path.resolve('tmp', 'ci-install-tests')
const helper = path.resolve('scripts', 'install-ci-dependencies.mjs')
const directories: string[] = []

afterEach(() => {
  for (const directory of directories.splice(0)) {
    expect(path.dirname(fs.realpathSync(directory))).toBe(fs.realpathSync(testRoot))
    fs.rmSync(directory, { recursive: true })
  }
})

function fixture(results: Array<{ status: number; output: string }>) {
  fs.mkdirSync(testRoot, { recursive: true })
  const directory = fs.mkdtempSync(path.join(testRoot, 'case with spaces-'))
  directories.push(directory)
  const bin = path.join(directory, 'bin with spaces')
  fs.mkdirSync(bin)
  const executable = path.join(bin, 'fake-pnpm.cjs')
  fs.writeFileSync(
    executable,
    `const fs = require('node:fs')
const path = require('node:path')
const input = ${JSON.stringify(results)}
const file = path.join(process.cwd(), 'calls.json')
const calls = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []
calls.push({ cwd: process.cwd(), args: process.argv.slice(2), marker: process.env.INSTALL_FIXTURE_MARKER })
fs.writeFileSync(file, JSON.stringify(calls))
const result = input[Math.min(calls.length - 1, input.length - 1)]
process.stdout.write('fixture stdout ' + calls.length + '\\n')
process.stderr.write(result.output + '\\n')
process.exitCode = result.status
`,
  )
  if (process.platform === 'win32') {
    fs.writeFileSync(
      path.join(bin, 'pnpm.cmd'),
      '@echo off\r\n"%INSTALL_FIXTURE_NODE%" "%~dp0fake-pnpm.cjs" %*\r\n',
    )
  } else {
    fs.writeFileSync(
      path.join(bin, 'pnpm'),
      '#!/bin/sh\nexec "$INSTALL_FIXTURE_NODE" "$(dirname "$0")/fake-pnpm.cjs" "$@"\n',
      { mode: 0o755 },
    )
  }
  const env = { ...process.env }
  const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') ?? 'PATH'
  env[pathKey] = bin + path.delimiter + (env[pathKey] ?? '')
  env.INSTALL_FIXTURE_NODE = process.execPath
  env.INSTALL_FIXTURE_MARKER = 'preserved-value'
  return {
    directory,
    env,
    calls: () => JSON.parse(fs.readFileSync(path.join(directory, 'calls.json'), 'utf8')),
    run: () => spawnSync(process.execPath, [helper], { cwd: directory, env, encoding: 'utf8' }),
  }
}

describe('CI native dependency installation recovery', () => {
  it('keeps a successful install to one attempt with no delay', async () => {
    const attempt = vi.fn().mockResolvedValue({ status: 0, output: connectTimeout })
    const wait = vi.fn()
    expect(await installCiDependencies({ cwd: 'checkout', attempt, wait, log: vi.fn() })).toBe(0)
    expect(attempt.mock.calls).toEqual([['checkout']])
    expect(wait).not.toHaveBeenCalled()
  })

  it('recovers the confirmed root postinstall timeout with bounded backoff', async () => {
    const attempt = vi
      .fn()
      .mockResolvedValueOnce({ status: 1, output: connectTimeout })
      .mockResolvedValueOnce({ status: 2, output: `\u001b[31m${connectTimeout}\u001b[0m` })
      .mockResolvedValueOnce({ status: 0, output: 'installed with integrity checks and scripts' })
    const wait = vi.fn().mockResolvedValue(undefined)
    const log = vi.fn()
    expect(await installCiDependencies({ cwd: 'checkout', attempt, wait, log })).toBe(0)
    expect(attempt.mock.calls).toEqual([['checkout'], ['checkout'], ['checkout']])
    expect(wait.mock.calls).toEqual([[1000], [2000]])
    expect(
      log.mock.calls.flat().filter((message: string) => message.includes('retrying')),
    ).toHaveLength(2)
  })

  it.each([
    'ERR_PNPM_OUTDATED_LOCKFILE',
    'ERR_PNPM_TARBALL_INTEGRITY',
    'ERR_PNPM_IGNORED_BUILDS',
    '. postinstall: error C2039: missing compiler symbol\n. postinstall: node-gyp failed to rebuild',
    ". postinstall: code: 'CERT_HAS_EXPIRED'\n. postinstall: node-gyp failed to rebuild",
    'warning: UND_ERR_CONNECT_TIMEOUT\n. postinstall: node-gyp failed to rebuild',
    "node-gyp failed to rebuild\ncode: 'UND_ERR_CONNECT_TIMEOUT'",
  ])('does not retry a different install failure: %s', async (output) => {
    const attempt = vi.fn().mockResolvedValue({ status: 17, output })
    const wait = vi.fn()
    expect(await installCiDependencies({ attempt, wait, log: vi.fn() })).toBe(17)
    expect(attempt).toHaveBeenCalledTimes(1)
    expect(wait).not.toHaveBeenCalled()
  })

  it('stops after the third transient failure and preserves its exit code', async () => {
    const attempt = vi
      .fn()
      .mockResolvedValueOnce({ status: 1, output: connectTimeout })
      .mockResolvedValueOnce({ status: 3, output: connectTimeout })
      .mockResolvedValueOnce({ status: 29, output: connectTimeout })
    const wait = vi.fn().mockResolvedValue(undefined)
    expect(await installCiDependencies({ attempt, wait, log: vi.fn() })).toBe(29)
    expect(attempt).toHaveBeenCalledTimes(3)
    expect(wait.mock.calls).toEqual([[1000], [2000]])
  })

  it('stops immediately if a later attempt fails for a different reason', async () => {
    const attempt = vi
      .fn()
      .mockResolvedValueOnce({ status: 1, output: connectTimeout })
      .mockResolvedValueOnce({ status: 7, output: 'ERR_PNPM_TARBALL_INTEGRITY' })
    const wait = vi.fn().mockResolvedValue(undefined)
    expect(await installCiDependencies({ attempt, wait, log: vi.fn() })).toBe(7)
    expect(attempt).toHaveBeenCalledTimes(2)
    expect(wait.mock.calls).toEqual([[1000]])
  })

  it('does not retry process launch or interruption errors', async () => {
    const error = new Error('spawn ENOENT')
    const attempt = vi.fn().mockRejectedValue(error)
    const wait = vi.fn()
    await expect(installCiDependencies({ attempt, wait, log: vi.fn() })).rejects.toBe(error)
    expect(attempt).toHaveBeenCalledTimes(1)
    expect(wait).not.toHaveBeenCalled()
  })

  it('executes the frozen install through the real platform shim and recovers a child timeout', () => {
    const original = fixture([
      { status: 1, output: connectTimeout },
      { status: 0, output: 'fixture install succeeded' },
    ])
    const baseline =
      process.platform === 'win32'
        ? spawnSync(
            process.env.ComSpec || 'cmd.exe',
            ['/d', '/s', '/c', 'pnpm install --frozen-lockfile'],
            { cwd: original.directory, env: original.env, encoding: 'utf8', windowsHide: true },
          )
        : spawnSync('pnpm', ['install', '--frozen-lockfile'], {
            cwd: original.directory,
            env: original.env,
            encoding: 'utf8',
          })
    expect(baseline.status).toBe(1)
    expect(original.calls()).toHaveLength(1)
    expect(baseline.stderr).toContain('UND_ERR_CONNECT_TIMEOUT')

    const setup = fixture([
      { status: 1, output: connectTimeout },
      { status: 0, output: 'fixture install succeeded' },
    ])
    const result = setup.run()
    expect(result.error).toBeUndefined()
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0)
    expect(setup.calls()).toEqual(
      Array.from({ length: 2 }, () => ({
        cwd: setup.directory,
        args: ['install', '--frozen-lockfile'],
        marker: 'preserved-value',
      })),
    )
    expect(result.stdout).toContain('fixture stdout 1')
    expect(result.stdout).toContain('fixture stdout 2')
    expect(result.stderr).toContain(connectTimeout)
    expect(result.stderr).toContain('fixture install succeeded')
  })

  it('returns the actual final child status after exhausting the finite retry budget', () => {
    const setup = fixture([
      { status: 1, output: connectTimeout },
      { status: 3, output: connectTimeout },
      { status: 23, output: connectTimeout },
    ])
    const result = setup.run()
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(23)
    expect(setup.calls()).toHaveLength(3)
    expect(result.stderr.match(/ConnectTimeoutError/g)).toHaveLength(3)
    expect(result.stdout).toContain('Installation failed with exit 23; no further attempts.')
  })

  it('does not retry or hide a real child compiler failure', () => {
    const setup = fixture([{ status: 19, output: '. postinstall: error C2039: missing symbol' }])
    const result = setup.run()
    expect(result.status).toBe(19)
    expect(setup.calls()).toHaveLength(1)
    expect(result.stderr).toContain('error C2039: missing symbol')
  })
})
