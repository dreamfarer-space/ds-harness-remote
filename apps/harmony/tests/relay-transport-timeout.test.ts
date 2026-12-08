/**
 * Conformance tests for HarmonyOS RelayTransport server-driven `webrtcFallbackTimeoutMs`
 * parsing/clamping and sanitized TURN attempt/fallback diagnostics (`net/RelayTransport.ets`).
 *
 * The ETS sources cannot be imported by Node directly, so esbuild transpiles the real
 * `RelayTransport.ets` on the fly with lightweight stubs for `@kit.*` HarmonyOS modules.
 */
import { build, type Plugin } from 'esbuild'
import { rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const etsRoot = join(here, '..', 'entry', 'src', 'main', 'ets')
const entryPath = join(here, '.relay-transport-timeout-entry.ts')
const bundlePath = join(here, '.relay-transport-timeout-bundle.mjs')

interface IceServerSummary {
  total: number
  turnCount: number
  stunCount: number
  hasTurn: boolean
}

interface RelayTransportHelpersModule {
  parseServerWebrtcFallbackTimeoutMs(raw: number | undefined): number | undefined
  resolveWebrtcFallbackTimeoutMs(
    serverHintMs: number | undefined,
    localDefaultMs: number,
    hasIceServers: boolean
  ): number
  summarizeIceServersForDiagnostics(iceJson: string): IceServerSummary
  classifyFallbackReason(rawReason: string): string
  formatTurnAttemptDiagnostic(summary: IceServerSummary, timeoutMs: number): string
  formatTurnFallbackDiagnostic(
    summary: IceServerSummary,
    timeoutMs: number,
    reason: string,
    localCandidates: number
  ): string
}

let helpers!: RelayTransportHelpersModule

const harmonyKitStubPlugin: Plugin = {
  name: 'harmony-kit-stub',
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /^@kit\./ }, args => ({
      path: args.path,
      namespace: 'harmony-kit-stub',
    }))
    pluginBuild.onLoad({ filter: /.*/, namespace: 'harmony-kit-stub' }, () => ({
      contents: `
        export const webSocket = { createWebSocket: () => ({ on() {}, off() {}, connect() {}, send() {}, close() {} }) };
        export const hilog = { info() {}, warn() {}, error() {}, debug() {} };
        export const webview = {};
        export const cryptoFramework = {};
      `,
      loader: 'js',
    }))
  },
}

beforeAll(async () => {
  writeFileSync(
    entryPath,
    `export {
      parseServerWebrtcFallbackTimeoutMs,
      resolveWebrtcFallbackTimeoutMs,
      summarizeIceServersForDiagnostics,
      classifyFallbackReason,
      formatTurnAttemptDiagnostic,
      formatTurnFallbackDiagnostic,
    } from ${JSON.stringify(join(etsRoot, 'net', 'RelayTransport.ets'))}\n`,
    'utf8',
  )
  await build({
    entryPoints: [entryPath],
    outfile: bundlePath,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    loader: { '.ets': 'ts' },
    plugins: [harmonyKitStubPlugin],
    resolveExtensions: ['.ets', '.ts', '.js'],
  })
  helpers = (await import(`${bundlePath}?t=${Date.now()}`)) as RelayTransportHelpersModule
})

afterAll(() => {
  rmSync(entryPath, { force: true })
  rmSync(bundlePath, { force: true })
})

describe('HarmonyOS RelayTransport server-driven fallback timeout and sanitized TURN diagnostics', () => {
  it('parses and clamps server webrtcFallbackTimeoutMs within [2000, 12000] and clamps empty ICE to 4000', () => {
    // Standard server 8000ms hint is honored directly.
    expect(helpers.parseServerWebrtcFallbackTimeoutMs(8000)).toBe(8000)
    expect(helpers.resolveWebrtcFallbackTimeoutMs(8000, 8000, true)).toBe(8000)

    // Backward compatibility: older server omitting hint falls back to clamped local default.
    expect(helpers.parseServerWebrtcFallbackTimeoutMs(-1)).toBeUndefined()
    expect(helpers.parseServerWebrtcFallbackTimeoutMs(0)).toBeUndefined()
    expect(helpers.resolveWebrtcFallbackTimeoutMs(undefined, 8000, true)).toBe(8000)

    // Bounds clamping: < 2000 -> 2000, > 12000 -> 12000.
    expect(helpers.parseServerWebrtcFallbackTimeoutMs(500)).toBe(2000)
    expect(helpers.parseServerWebrtcFallbackTimeoutMs(25000)).toBe(12000)
    expect(helpers.resolveWebrtcFallbackTimeoutMs(500, 8000, true)).toBe(2000)
    expect(helpers.resolveWebrtcFallbackTimeoutMs(25000, 8000, true)).toBe(12000)

    // Empty-ICE attempts clamp to 4000ms without extending shorter server hints.
    expect(helpers.resolveWebrtcFallbackTimeoutMs(8000, 8000, false)).toBe(4000)
    expect(helpers.resolveWebrtcFallbackTimeoutMs(undefined, 8000, false)).toBe(4000)
    expect(helpers.resolveWebrtcFallbackTimeoutMs(3000, 8000, false)).toBe(3000)
  })

  it('summarizes ICE servers and formats TURN diagnostics without leaking credentials, IPs, or SDP', () => {
    const iceJson = JSON.stringify([
      { urls: 'stun:stun.example.com:3478' },
      {
        urls: ['turn:203.0.113.42:3478?transport=udp', 'turns:turn.example.com:5349?transport=tcp'],
        username: 'secret-harmony-user',
        credential: 'super-secret-harmony-credential',
      },
    ])
    const summary = helpers.summarizeIceServersForDiagnostics(iceJson)
    expect(summary).toMatchObject({
      hasTurn: true,
      turnCount: 1,
      stunCount: 1,
      total: 2,
    })

    const attemptLog = helpers.formatTurnAttemptDiagnostic(summary, 8000)
    expect(JSON.parse(attemptLog)).toEqual({
      turnConfigured: true,
      turnServerCount: 1,
      stunServerCount: 1,
      iceEmpty: false,
      timeoutMs: 8000,
    })

    const fallbackLog = helpers.formatTurnFallbackDiagnostic(
      summary,
      8000,
      'answer-timeout: secret-sdp v=0 203.0.113.42',
      3,
    )
    expect(JSON.parse(fallbackLog)).toEqual({
      reason: 'timeout',
      turnConfigured: true,
      turnServerCount: 1,
      stunServerCount: 1,
      iceEmpty: false,
      timeoutMs: 8000,
      localCandidates: 3,
    })

    for (const line of [attemptLog, fallbackLog]) {
      expect(line).not.toContain('secret-harmony-user')
      expect(line).not.toContain('super-secret-harmony-credential')
      expect(line).not.toContain('203.0.113.42')
      expect(line).not.toContain('v=0')
    }

    // Empty or malformed ICE JSON yields zero counts safely.
    expect(helpers.summarizeIceServersForDiagnostics('[]')).toMatchObject({
      hasTurn: false,
      turnCount: 0,
      stunCount: 0,
      total: 0,
    })
    expect(helpers.summarizeIceServersForDiagnostics('not-json')).toMatchObject({
      hasTurn: false,
      turnCount: 0,
      stunCount: 0,
      total: 0,
    })
  })
})
