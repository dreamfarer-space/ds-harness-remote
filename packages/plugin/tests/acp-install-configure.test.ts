import { chmod, mkdir, mkdtemp, rm, symlink, utimes, writeFile } from 'node:fs/promises'
import { hostname, tmpdir } from 'node:os'
import { join, posix, win32 } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runScenarios } from '../../../scripts/test-scenarios.mjs'
import { resolveConfig, type Config } from '../src/config.js'
import { CONTROL_RPC_PREFIX } from '../src/control-route.js'
import { PluginControlRuntime, type PluginSettingsBinding } from '../src/control-runtime.js'
import type { HostAuthorizationControl, HostConnectionHandle } from '../src/client-runtime.js'
import type { ControlResult } from '../src/control-result.js'
import {
  candidateBinaryPaths,
  defaultCheckExecutableAsync,
  installOrConfigureBackend,
  findExistingBinary,
  isBuiltinAcpBackend,
  lookupSystemPathAsync,
  BUILTIN_ACP_SPECS,
} from '../src/acp/backend-installer.js'
import { codexBinaryCandidatesAsync } from '../src/codex/domain.js'

const directories: string[] = []

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(directories.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
})

describe('acp-backend-installer candidate paths & safety', () => {
  it('validates builtin backends whitelist', () => {
    expect(isBuiltinAcpBackend('hermes')).toBe(true)
    expect(isBuiltinAcpBackend('kimi')).toBe(true)
    expect(isBuiltinAcpBackend('cursor')).toBe(true)
    expect(isBuiltinAcpBackend('claude')).toBe(true)
    expect(isBuiltinAcpBackend('codex')).toBe(true)
    expect(isBuiltinAcpBackend('pi')).toBe(true)
    expect(isBuiltinAcpBackend('opencode')).toBe(true)
    expect(isBuiltinAcpBackend('antigravity')).toBe(true)
    expect(isBuiltinAcpBackend('malicious-pkg')).toBe(false)
  })

  it('generates Windows candidate paths including drive letters and AppData', () => {
    const candidates = candidateBinaryPaths('hermes', {
      platform: 'win32',
      env: { LOCALAPPDATA: 'C:\\mock-env\\fixture-user\\AppData\\Local' },
      homedir: 'C:\\mock-env\\fixture-user',
    })
    expect(candidates).toContain('D:\\Hermes\\bin\\hermes.exe')
    expect(candidates).toContain('C:\\Hermes\\bin\\hermes.exe')
  })

  it('generates macOS candidate paths including Applications and home', () => {
    const candidates = candidateBinaryPaths('cursor', {
      platform: 'darwin',
      homedir: '/mock-env/fixture-user',
    })
    expect(candidates).toContain('/mock-env/fixture-user/.local/bin/agent')
    expect(candidates).toContain('/Applications/Cursor.app/Contents/MacOS/agent')

    const kimiCandidates = candidateBinaryPaths('kimi', {
      platform: 'darwin',
      homedir: '/mock-env/fixture-user',
    })
    expect(kimiCandidates).toContain('/mock-env/fixture-user/.kimi-code/bin/kimi')
  })
})

describe('settings.acp.installOrConfigure endpoint & workflow', () => {
  it('case (a): scans existing binary and automatically writes back absolute path and enables backend', async () => {
    const directory = await temporaryDirectory()
    const initialConfig: Config = {
      acp: {
        enabled: false,
        backends: [{ id: 'hermes', enabled: false, command: 'hermes' }],
      },
    }
    const settings = settingsBinding(initialConfig)
    const setAgentBackendsMock = vi.fn(async () => undefined)
    const mockHost = { setAgentBackends: setAgentBackendsMock } as unknown as HostAuthorizationControl
    const runtime = new PluginControlRuntime(resolveConfig(settings.get()), directory, settings, undefined, mockHost)
    const handler = register(runtime)

    // Mock backend installer to simulate finding Hermes at D:\Hermes\bin\hermes.exe
    const mockOutcome = {
      action: 'configured' as const,
      detectedCommand: 'D:\\Hermes\\bin\\hermes.exe',
      downloadUrl: BUILTIN_ACP_SPECS.hermes.downloadUrl,
    }
    const installerModule = await import('../src/acp/backend-installer.js')
    const spy = vi.spyOn(installerModule, 'installOrConfigureBackend').mockResolvedValue(mockOutcome)

    const res = await handler('settings.acp.installOrConfigure', { backend: 'hermes' }, signal())
    expect(res.ok).toBe(true)
    if (!res.ok) return

    expect(res.value).toMatchObject({
      acpInstallResult: {
        backend: 'hermes',
        action: 'configured',
      },
    })

    // Check that settings.replace was called and configuration updated
    const saved = resolveConfig(settings.get())
    const savedHermes = saved.acp?.backends.find(b => b.id === 'hermes')
    expect(savedHermes?.enabled).toBe(true)
    expect(savedHermes?.command).toBe('D:\\Hermes\\bin\\hermes.exe')
    expect(saved.acp?.enabled).toBe(true)
    expect(setAgentBackendsMock).toHaveBeenCalledWith(expect.objectContaining({
      acp: expect.objectContaining({ enabled: true }),
    }))

    spy.mockRestore()
  })

  it('case (b): executes silent npm install for npm package backend and enables it', async () => {
    const directory = await temporaryDirectory()
    const initialConfig: Config = {
      acp: {
        enabled: false,
        backends: [{ id: 'claude', enabled: false, command: 'claude-agent-acp' }],
      },
    }
    const settings = settingsBinding(initialConfig)
    const runtime = new PluginControlRuntime(resolveConfig(settings.get()), directory, settings, undefined, undefined)
    const handler = register(runtime)

    const mockOutcome = {
      action: 'installed' as const,
      detectedCommand: 'D:\\npm-global\\claude-agent-acp.cmd',
      downloadUrl: BUILTIN_ACP_SPECS.claude.downloadUrl,
    }
    const installerModule = await import('../src/acp/backend-installer.js')
    const spy = vi.spyOn(installerModule, 'installOrConfigureBackend').mockResolvedValue(mockOutcome)

    const res = await handler('settings.acp.installOrConfigure', { backend: 'claude' }, signal())
    expect(res.ok).toBe(true)
    if (!res.ok) return

    expect(res.value).toMatchObject({
      acpInstallResult: {
        backend: 'claude',
        action: 'installed',
      },
    })

    const saved = resolveConfig(settings.get())
    const savedClaude = saved.acp?.backends.find(b => b.id === 'claude')
    expect(savedClaude?.enabled).toBe(true)
    expect(savedClaude?.command).toBe('D:\\npm-global\\claude-agent-acp.cmd')
    expect(saved.acp?.enabled).toBe(true)

    spy.mockRestore()
  })

  it('case (c): returns download guide for desktop software when binary is not found', async () => {
    const directory = await temporaryDirectory()
    const initialConfig: Config = {
      acp: {
        enabled: false,
        backends: [{ id: 'cursor', enabled: false, command: 'agent' }],
      },
    }
    const settings = settingsBinding(initialConfig)
    const runtime = new PluginControlRuntime(resolveConfig(settings.get()), directory, settings, undefined, undefined)
    const handler = register(runtime)

    const mockOutcome = {
      action: 'download_required' as const,
      downloadUrl: 'https://cursor.com',
    }
    const installerModule = await import('../src/acp/backend-installer.js')
    const spy = vi.spyOn(installerModule, 'installOrConfigureBackend').mockResolvedValue(mockOutcome)

    const res = await handler('settings.acp.installOrConfigure', { backend: 'cursor' }, signal())
    expect(res.ok).toBe(true)
    if (!res.ok) return

    expect(res.value).toMatchObject({
      acpInstallResult: {
        backend: 'cursor',
        action: 'download_required',
        downloadUrl: 'https://cursor.com',
      },
    })

    // Config should not be modified to enable broken binary
    const saved = resolveConfig(settings.get())
    const savedCursor = saved.acp?.backends.find(b => b.id === 'cursor')
    expect(savedCursor?.enabled).toBe(false)

    spy.mockRestore()
  })

  it('backend-installer directly tests silent installer runner execution with mock execFile', async () => {
    let installed = false
    const mockExec = vi.fn(async () => {
      installed = true
      return { stdout: 'added 1 package', stderr: '' }
    })
    const checkExecutableMock = vi.fn((path: string) => installed && path.includes('pi-acp'))
    const mockNpmCli = 'C:\\mock-env\\node_modules\\npm\\bin\\npm-cli.js'

    const outcome = await installOrConfigureBackend('pi', {
      platform: 'win32',
      npmPrefix: 'D:\\npm-global',
      npmCliPath: mockNpmCli,
      execFileImpl: mockExec,
      checkExecutable: checkExecutableMock,
    })

    expect(mockExec).toHaveBeenCalled()
    const call = mockExec.mock.calls[0] as unknown as [string, string[], { timeout: number }]
    expect(call[0]).toBe(process.execPath)
    expect(call[1]).toEqual([mockNpmCli, 'install', '-g', 'pi-acp', '--no-fund', '--no-audit'])
    expect(call[2].timeout).toBe(120_000)
    // Verify no shell executable is passed
    expect(call[0]).not.toMatch(/cmd(?:\\.exe)?$/i)
    expect(call[0]).not.toMatch(/powershell(?:\\.exe)?$/i)
    expect(call[0]).not.toMatch(/bash(?:\\.exe)?$/i)
    expect(outcome.action).toBe('installed')
    expect(outcome.detectedCommand).toContain('pi-acp')
  })

  it('backend-installer fails cleanly if installed binary cannot be located after npm install', async () => {
    const mockExec = vi.fn(async () => ({ stdout: 'added 1 package', stderr: '' }))
    const checkExecutableMock = vi.fn(() => false) // Never finds binary
    const mockNpmCli = 'C:\\mock-env\\node_modules\\npm\\bin\\npm-cli.js'

    await expect(installOrConfigureBackend('pi', {
      platform: 'win32',
      npmPrefix: 'D:\\npm-global',
      npmCliPath: mockNpmCli,
      execFileImpl: mockExec,
      checkExecutable: checkExecutableMock,
    })).rejects.toThrow(/Installation of Pi completed but executable could not be verified/)
  })

  it('rejects invalid or unauthorized backend names before invoking installer', async () => {
    const directory = await temporaryDirectory()
    const settings = settingsBinding({ acp: { enabled: true, backends: [] } })
    const runtime = new PluginControlRuntime(resolveConfig(settings.get()), directory, settings, undefined, undefined)
    const handler = register(runtime)

    const res = await handler('settings.acp.installOrConfigure', { backend: 'malicious-agent' }, signal())
    expect(res.ok).toBe(false)
    if (res.ok) return
    expect(res.error.message).toContain('A valid built-in ACP backend is required')
  })

  it('defaultCheckExecutable distinguishes regular files from directories', async () => {
    const { writeFile } = await import('node:fs/promises')
    const { defaultCheckExecutable } = await import('../src/acp/backend-installer.js')
    const tempDir = await temporaryDirectory()
    const testFile = join(tempDir, 'executable.cmd')
    await writeFile(testFile, 'echo test')

    expect(defaultCheckExecutable(testFile, 'win32')).toBe(true)
    expect(defaultCheckExecutable(tempDir, 'win32')).toBe(false)
  })

  it('candidateBinaryPaths skips npm directory scans for desktop-only backends', () => {
    const cursorCandidates = candidateBinaryPaths('cursor', {
      platform: 'win32',
      npmPrefix: 'D:\\should-not-be-scanned',
    })
    expect(cursorCandidates.some(c => c.includes('should-not-be-scanned'))).toBe(false)

    const piCandidates = candidateBinaryPaths('pi', {
      platform: 'win32',
      npmPrefix: 'D:\\should-be-scanned',
    })
    expect(piCandidates.some(c => c.includes('should-be-scanned'))).toBe(true)
  })

  it('defaultCheckExecutableAsync validates regular files, symlinks, permissions, and directories across platforms', async () => {
    const tempDir = await temporaryDirectory()
    const winExe = join(tempDir, 'tool.exe')
    const winCmd = join(tempDir, 'tool.cmd')
    const winTxt = join(tempDir, 'readme.txt')
    const posixExec = join(tempDir, 'cli-bin')
    const posixNonExec = join(tempDir, 'plain-file')
    const symlinkExec = join(tempDir, 'cli-link')
    const brokenLink = join(tempDir, 'broken-link')

    await writeFile(winExe, 'binary')
    await writeFile(winCmd, '@echo off')
    await writeFile(winTxt, 'text')
    await writeFile(posixExec, '#!/bin/sh\necho ok\n')
    await chmod(posixExec, 0o755)
    await writeFile(posixNonExec, 'data')
    await chmod(posixNonExec, 0o644)
    await symlink(posixExec, symlinkExec)
    await symlink(join(tempDir, 'does-not-exist'), brokenLink)

    await runScenarios([
      { name: 'win32 accepts .exe regular file', run: async () => expect(await defaultCheckExecutableAsync(winExe, 'win32')).toBe(true) },
      { name: 'win32 accepts .cmd regular file', run: async () => expect(await defaultCheckExecutableAsync(winCmd, 'win32')).toBe(true) },
      { name: 'win32 rejects non-executable extension', run: async () => expect(await defaultCheckExecutableAsync(winTxt, 'win32')).toBe(false) },
      { name: 'win32 rejects directory', run: async () => expect(await defaultCheckExecutableAsync(tempDir, 'win32')).toBe(false) },
      { name: 'posix accepts +x file', run: async () => expect(await defaultCheckExecutableAsync(posixExec, 'linux')).toBe(true) },
      { name: 'posix rejects non-executable file', run: async () => expect(await defaultCheckExecutableAsync(posixNonExec, 'linux')).toBe(false) },
      { name: 'posix follows symlink to executable file', run: async () => expect(await defaultCheckExecutableAsync(symlinkExec, 'linux')).toBe(true) },
      { name: 'posix rejects broken symlink', run: async () => expect(await defaultCheckExecutableAsync(brokenLink, 'linux')).toBe(false) },
      { name: 'posix rejects directory', run: async () => expect(await defaultCheckExecutableAsync(tempDir, 'linux')).toBe(false) },
      { name: 'missing path returns false', run: async () => expect(await defaultCheckExecutableAsync(join(tempDir, 'missing'), 'linux')).toBe(false) },
    ])
  })

  it('lookupSystemPathAsync enforces safety, extension priority, and PATH order preservation', async () => {
    await runScenarios([
      {
        name: 'win32 prefers .exe over earlier .cmd/.bat/.com',
        run: async () => {
          const execMock = vi.fn(async () => ({
            stdout: [
              'C:\\tools\\first\\codex.com',
              'C:\\tools\\second\\codex.bat',
              'C:\\tools\\third\\codex.cmd',
              'C:\\tools\\fourth\\codex.exe',
              'C:\\tools\\fifth\\codex',
            ].join('\r\n'),
            stderr: '',
          }))
          const found = await lookupSystemPathAsync('codex', 'win32', async () => true, execMock)
          expect(execMock).toHaveBeenCalledWith('where', ['codex'], {
            encoding: 'utf8',
            timeout: 5000,
            windowsHide: true,
          })
          expect(found).toBe(win32.resolve('C:\\tools\\fourth\\codex.exe'))
        },
      },
      {
        name: 'win32 preserves original where PATH order among equal extensions even when async checks settle out of order',
        run: async () => {
          const first = 'C:\\first-path\\agent.cmd'
          const second = 'C:\\second-path\\agent.cmd'
          const execMock = vi.fn(async () => ({
            stdout: `${first}\r\n${second}\r\n`,
            stderr: '',
          }))
          const checkMock = vi.fn(async (candidate: string) => {
            // Make the first candidate settle slower than the second candidate.
            if (candidate === first) {
              await new Promise(resolve => setTimeout(resolve, 15))
            }
            return true
          })
          const found = await lookupSystemPathAsync('agent', 'win32', checkMock, execMock)
          expect(found).toBe(win32.resolve(first))
        },
      },
      {
        name: 'win32 skips non-executable or directory matches',
        run: async () => {
          const execMock = vi.fn(async () => ({
            stdout: 'C:\\dir-named\\codex.exe\r\nC:\\real\\codex.cmd\r\n',
            stderr: '',
          }))
          const found = await lookupSystemPathAsync(
            'codex',
            'win32',
            async candidate => candidate.endsWith('.cmd'),
            execMock,
          )
          expect(found).toBe(win32.resolve('C:\\real\\codex.cmd'))
        },
      },
      {
        name: 'posix verifies first non-empty line with checkExecutable and resolves path',
        run: async () => {
          const execMock = vi.fn(async () => ({
            stdout: '\n/usr/local/bin/../bin/codex\n/opt/other/codex\n',
            stderr: '',
          }))
          const found = await lookupSystemPathAsync('codex', 'linux', async () => true, execMock)
          expect(execMock).toHaveBeenCalledWith('which', ['codex'], {
            encoding: 'utf8',
            timeout: 5000,
            windowsHide: true,
          })
          expect(found).toBe(posix.resolve('/usr/local/bin/../bin/codex'))
        },
      },
      {
        name: 'posix returns undefined when checkExecutable returns false or rejects',
        run: async () => {
          const execMock = vi.fn(async () => ({ stdout: '/usr/bin/codex\n', stderr: '' }))
          expect(await lookupSystemPathAsync('codex', 'linux', async () => false, execMock)).toBeUndefined()
          expect(await lookupSystemPathAsync('codex', 'linux', async () => { throw new Error('EACCES') }, execMock)).toBeUndefined()
        },
      },
      {
        name: 'returns undefined when probe subprocess rejects or times out',
        run: async () => {
          const execMock = vi.fn(async () => { throw new Error('ETIMEDOUT') })
          expect(await lookupSystemPathAsync('codex', 'linux', async () => true, execMock)).toBeUndefined()
          expect(await lookupSystemPathAsync('codex', 'win32', async () => true, execMock)).toBeUndefined()
        },
      },
      ...[
        { label: 'empty string', input: '' },
        { label: 'whitespace only', input: '   \t  ' },
        { label: 'leading dash flag', input: '-a' },
        { label: 'trimmed leading dash flag', input: ' --version' },
        { label: 'carriage return', input: 'codex\r' },
        { label: 'line feed', input: 'codex\nwhoami' },
        { label: 'null byte', input: 'codex\0' },
      ].map(({ label, input }) => ({
        name: `rejects unsafe command (${label}) without spawning subprocess`,
        run: async () => {
          const execMock = vi.fn(async () => ({ stdout: '/usr/bin/codex\n', stderr: '' }))
          expect(await lookupSystemPathAsync(input, 'linux', async () => true, execMock)).toBeUndefined()
          expect(await lookupSystemPathAsync(input, 'win32', async () => true, execMock)).toBeUndefined()
          expect(execMock).not.toHaveBeenCalled()
        },
      })),
    ])
  })

  it('codexBinaryCandidatesAsync discovers macOS, Windows, and Linux candidates asynchronously', async () => {
    await runScenarios([
      {
        name: 'explicit non-codex command returns immediately on all platforms',
        run: async () => {
          expect(await codexBinaryCandidatesAsync('/custom/codex', 'darwin', '/unused')).toEqual(['/custom/codex'])
          expect(await codexBinaryCandidatesAsync('C:\\tools\\codex.exe', 'win32', '/unused')).toEqual(['C:\\tools\\codex.exe'])
          expect(await codexBinaryCandidatesAsync('/usr/bin/codex', 'linux', '/unused')).toEqual(['/usr/bin/codex'])
        },
      },
      {
        name: 'linux returns configured codex fallback',
        run: async () => {
          expect(await codexBinaryCandidatesAsync('codex', 'linux', '/unused')).toEqual(['codex'])
        },
      },
      {
        name: 'darwin resolves executable entrypoint from codex-package.json and appends fallbacks',
        run: async () => {
          const home = await temporaryDirectory()
          const codexCli = join(home, 'Applications', 'ChatGPT.app', 'Contents', 'Resources', 'codex-cli')
          await mkdir(codexCli, { recursive: true })
          const entrypoint = join(codexCli, 'codex-bin')
          await writeFile(entrypoint, '#!/bin/sh\necho ok\n')
          await chmod(entrypoint, 0o755)
          await writeFile(join(codexCli, 'codex-package.json'), JSON.stringify({ entrypoint: 'codex-bin' }))

          const candidates = await codexBinaryCandidatesAsync('codex', 'darwin', home)
          expect(candidates[0]).toBe(entrypoint)
          expect(candidates).toContain('/Applications/ChatGPT.app/Contents/Resources/codex')
          expect(candidates).toContain(join(home, 'Applications', 'ChatGPT.app', 'Contents', 'Resources', 'codex'))
          expect(candidates.at(-1)).toBe('codex')
        },
      },
      {
        name: 'win32 orders bundled builds by newest mtimeMs and handles missing directories',
        run: async () => {
          const localAppData = await temporaryDirectory()
          const binRoot = join(localAppData, 'OpenAI', 'Codex', 'bin')
          const olderDir = join(binRoot, 'build-old')
          const newerDir = join(binRoot, 'build-new')
          await mkdir(olderDir, { recursive: true })
          await mkdir(newerDir, { recursive: true })
          const older = join(olderDir, 'codex.exe')
          const newer = join(newerDir, 'codex.exe')
          await writeFile(older, '')
          await writeFile(newer, '')
          const oldTime = new Date(Date.now() - 60_000)
          await utimes(older, oldTime, oldTime)

          const previous = process.env.LOCALAPPDATA
          process.env.LOCALAPPDATA = localAppData
          try {
            expect(await codexBinaryCandidatesAsync('codex', 'win32', join(localAppData, 'home'))).toEqual([newer, older, 'codex'])
            process.env.LOCALAPPDATA = join(localAppData, 'missing-dir')
            expect(await codexBinaryCandidatesAsync('codex', 'win32', join(localAppData, 'home'))).toEqual(['codex'])
          } finally {
            if (previous === undefined) delete process.env.LOCALAPPDATA
            else process.env.LOCALAPPDATA = previous
          }
        },
      },
    ])
  })
})

function register(runtime: PluginControlRuntime) {
  let handler: ((endpoint: string, payload: unknown, signal: AbortSignal) => Promise<ControlResult<unknown>>) | undefined
  let channel: string | undefined
  runtime.register({
    rpc: {
      handle: (registeredChannel, next) => {
        channel = registeredChannel
        handler = next
        return async () => undefined
      },
    },
  } satisfies HostConnectionHandle)
  expect(channel).toBe(CONTROL_RPC_PREFIX)
  if (handler === undefined) throw new Error('control handler was not registered')
  return handler
}

function settingsBinding(initial: Config): PluginSettingsBinding {
  let value = structuredClone(initial)
  return {
    get: () => structuredClone(value),
    replace: async section => { value = structuredClone(section) },
  }
}

function signal(): AbortSignal { return new AbortController().signal }

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-remote-test-acp-'))
  directories.push(directory)
  return directory
}
