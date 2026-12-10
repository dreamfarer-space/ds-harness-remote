#!/usr/bin/env node
/**
 * Fork-only deterministic offline performance benchmark suite for Stitch Loop `epk91HSEThA`
 * ("优化系统性能") in `dreamfarer-space/ds-harness-remote`.
 *
 * Writes JSON reports to git-ignored `artifacts/perf-benchmark.json` (or `--out <path>`).
 * Never submit `.stitch/` to upstream `liguobao/ds-harness-remote`.
 */

import { execFileSync } from 'node:child_process';
import { createHash, scryptSync } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const DEFAULT_ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));

export const LOOP_ID = 'epk91HSEThA';
export const DEFAULT_WARMUP_ROUNDS = 5;
export const DEFAULT_SAMPLE_ROUNDS = 21;
export const DEFAULT_OUTPUT_REL = 'artifacts/perf-benchmark.json';

export const METRIC_IDS = Object.freeze([
  'client-plugin-bundle-size',
  'noise-secure-throughput-mb-s',
  'rtc-chunk-throughput-mb-s',
  'wire-json-large-ms',
  'compact-history-ms',
  'history-cache-op-us',
  'host-cold-import-ms',
  'terminal-snapshot-ms',
  'server-store-save-ms',
]);

export const METRIC_DIRECTIONS = Object.freeze({
  'client-plugin-bundle-size': 'DOWN',
  'noise-secure-throughput-mb-s': 'UP',
  'rtc-chunk-throughput-mb-s': 'UP',
  'wire-json-large-ms': 'DOWN',
  'compact-history-ms': 'DOWN',
  'history-cache-op-us': 'DOWN',
  'host-cold-import-ms': 'DOWN',
  'terminal-snapshot-ms': 'DOWN',
  'server-store-save-ms': 'DOWN',
});

const METRIC_ID_SET = new Set(METRIC_IDS);

function maybeRunGc() {
  if (typeof globalThis.gc === 'function') {
    globalThis.gc();
  }
}

// --- Deterministic Seeded PRNG & Helpers ---

export function toPosixPath(filePath) {
  return String(filePath).replace(/\\/g, '/').replace(/^\.\//, '');
}

/** Mulberry32 deterministic PRNG returning floats in [0, 1). */
export function createSeededRng(seed = 0x51a7c401) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic Uint8Array filled with seeded pseudorandom bytes. */
export function createSeededBytes(length, seed = 0x51a7c401) {
  const rng = createSeededRng(seed);
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i += 4) {
    const word = Math.floor(rng() * 0x100000000) >>> 0;
    out[i] = word & 0xff;
    if (i + 1 < length) out[i + 1] = (word >>> 8) & 0xff;
    if (i + 2 < length) out[i + 2] = (word >>> 16) & 0xff;
    if (i + 3 < length) out[i + 3] = (word >>> 24) & 0xff;
  }
  return out;
}

const ASCII_ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 _-./:';

export function createSeededText(length, rng) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ASCII_ALPHABET[Math.floor(rng() * ASCII_ALPHABET.length)];
  }
  return out;
}

// --- Statistics Helpers ---

export function roundMetric(value, decimals = 2) {
  if (!Number.isFinite(value)) {
    throw new Error(`Expected finite metric value, got ${String(value)}`);
  }
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Linear-interpolated percentile over a sorted non-empty numeric array.
 * `p` is in [0, 100], e.g. 50 for median, 95 for p95.
 */
export function percentile(sortedValues, p) {
  if (!Array.isArray(sortedValues) || sortedValues.length === 0) {
    throw new Error('Cannot compute percentile of an empty sample set.');
  }
  if (sortedValues.length === 1) return sortedValues[0];
  const clamped = Math.max(0, Math.min(100, p));
  const rank = (clamped / 100) * (sortedValues.length - 1);
  const lower = Math.floor(rank);
  const upper = Math.ceil(rank);
  if (lower === upper) return sortedValues[lower];
  const weight = rank - lower;
  return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
}

export function summarizeSamples(samples, decimals = 2) {
  if (!Array.isArray(samples) || samples.length === 0) {
    throw new Error('Cannot summarize empty samples.');
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const rawMedian = percentile(sorted, 50);
  const rawP25 = percentile(sorted, 25);
  const rawP75 = percentile(sorted, 75);
  const median = roundMetric(rawMedian, decimals);
  const p95 = roundMetric(percentile(sorted, 95), decimals);
  const min = roundMetric(sorted[0], decimals);
  const max = roundMetric(sorted[sorted.length - 1], decimals);
  const iqrPct = rawMedian > 0 ? roundMetric(((rawP75 - rawP25) / rawMedian) * 100, 1) : 0;
  return {
    value: median,
    median,
    p95,
    min,
    max,
    iqrPct,
  };
}

export function compareBenchmarkReports(baselineReport, currentReport, thresholdPct = 5) {
  const rows = [];
  for (const id of METRIC_IDS) {
    const base = baselineReport?.metrics?.[id];
    const curr = currentReport?.metrics?.[id];
    if (!base || !curr) continue;
    const direction = METRIC_DIRECTIONS[id] ?? 'DOWN';
    const deltaPct = base.value > 0
      ? roundMetric(((curr.value - base.value) / base.value) * 100, 2)
      : 0;
    const improvementPct = direction === 'UP' ? deltaPct : -deltaPct;
    const maxIqrPct = roundMetric(Math.max(base.iqrPct ?? 0, curr.iqrPct ?? 0), 1);
    let verdict = 'NOISE';
    if (id === 'client-plugin-bundle-size') {
      verdict = curr.value > base.value ? 'REGRESSED' : curr.value < base.value ? 'IMPROVED' : 'UNCHANGED';
    } else if (Math.abs(improvementPct) >= thresholdPct) {
      if (maxIqrPct > 0 && Math.abs(improvementPct) < maxIqrPct) {
        verdict = 'INCONCLUSIVE';
      } else {
        verdict = improvementPct >= thresholdPct ? 'IMPROVED' : 'REGRESSED';
      }
    }
    rows.push({
      id,
      direction,
      unit: curr.unit,
      baseline: base.value,
      current: curr.value,
      deltaPct,
      improvementPct: roundMetric(improvementPct, 2),
      maxIqrPct,
      verdict,
    });
  }
  return rows;
}

// --- TS Module Loader (via tsx/esm/api) ---

let tsxRegistered = false;

async function ensureTsxRegistered() {
  if (tsxRegistered) return;
  const { register } = await import('tsx/esm/api');
  register();
  tsxRegistered = true;
}

async function importRepoTsModule(repoRoot, relPath) {
  await ensureTsxRegistered();
  const absPath = resolve(repoRoot, relPath);
  if (!existsSync(absPath)) {
    throw new Error(`Required module not found: ${toPosixPath(relPath)}`);
  }
  return import(pathToFileURL(absPath).href);
}

// --- Deterministic Fixture Builders ---

const WIRE_JSON_TARGET_BYTES = 2 * 1024 * 1024;

export function buildLargeWireJsonFixture(seed = 0x20260401) {
  const rng = createSeededRng(seed);
  const records = [];
  const recordCount = 520;
  for (let seq = 1; seq <= recordCount; seq += 1) {
    const role = seq % 3 === 0 ? 'tool/result' : seq % 2 === 0 ? 'assistant/message' : 'user/message';
    records.push({
      type: 'event',
      event: {
        seq,
        type: role,
        timestamp: 1_770_000_000_000 + seq * 1000,
        data: {
          id: `evt-${seq}`,
          sessionId: 'sess-wire-json-perf',
          text: createSeededText(3600, rng),
          meta: {
            turn: Math.floor(seq / 2),
            tokens: (seq * 37) % 4096,
            tags: ['perf', role, `bucket-${seq % 8}`],
          },
        },
      },
    });
  }

  // Pad the final record so the encoded UTF-8 payload hits 2 MiB cleanly and deterministically.
  const envelope = {
    v: 1,
    id: 'msg-wire-json-large-perf',
    type: 'rpc.response',
    timestamp: 1_770_000_500_000,
    payload: {
      requestId: 'req-wire-json-large-perf',
      result: {
        type: 'snapshot',
        cursor: recordCount,
        hasMore: false,
        records,
        padding: '',
      },
    },
  };
  const baseBytes = Buffer.byteLength(JSON.stringify(envelope), 'utf8');
  if (baseBytes < WIRE_JSON_TARGET_BYTES) {
    envelope.payload.result.padding = createSeededText(WIRE_JSON_TARGET_BYTES - baseBytes, rng);
  }
  const jsonText = JSON.stringify(envelope);
  const bytes = new TextEncoder().encode(jsonText);
  return {
    jsonText,
    bytes,
    recordCount,
    byteLength: bytes.byteLength,
  };
}

export function buildLongSessionFixture(seed = 0x20260402) {
  const rng = createSeededRng(seed);
  const records = [];
  const totalRounds = 120;

  let seq = 0;
  for (let round = 0; round < totalRounds; round += 1) {
    // 1. request/header with large tools & system prompt
    seq += 1;
    records.push({
      type: 'event',
      event: {
        seq,
        type: 'request/header',
        data: {
          header: {
            model: 'deepseek-reasoner',
            sessionId: 'sess-compact-perf',
            system: createSeededText(1200, rng),
            tools: Array.from({ length: 8 }, (_, idx) => ({
              name: `tool_${idx}`,
              description: createSeededText(120, rng),
            })),
          },
        },
      },
    });

    // 2. user/message (alternate between human prompt and injected context)
    seq += 1;
    const isInjected = round % 3 === 0;
    records.push({
      type: 'event',
      event: {
        seq,
        type: 'user/message',
        data: {
          message: {
            source: isInjected
              ? {
                kind: 'agent-instructions',
                replayState: { cursor: seq, hash: `h-${seq}` },
                entries: ['a', 'b', 'c'],
                sections: [{ title: 'rules', body: createSeededText(400, rng) }],
                baselineIdentity: 'base-v1',
              }
              : { kind: 'user', replayState: { cursor: seq } },
            content: [
              { type: 'text', text: createSeededText(isInjected ? 1800 : 240, rng) },
            ],
          },
        },
      },
    });

    // 3. assistant/message with stream usage and tool-call block
    seq += 1;
    records.push({
      type: 'event',
      event: {
        seq,
        type: 'assistant/message',
        data: {
          content: [
            { type: 'text', text: createSeededText(600, rng) },
            {
              type: 'tool-call',
              id: `tc-${round}`,
              name: round % 4 === 0 ? 'ds_bot_group_round' : 'workspace_read',
              input: { path: `src/module-${round}.ts`, snippet: createSeededText(900, rng) },
            },
          ],
          stream: [
            { type: 'chunk', chunk: { type: 'text-delta', text: createSeededText(150, rng) } },
            {
              type: 'chunk',
              chunk: {
                type: 'usage',
                usage: { inputTokens: 1024 + round, outputTokens: 256 + round, totalTokens: 1280 + round * 2 },
              },
            },
          ],
        },
      },
    });

    // 4. tool/result (every 4th round carries a ds-bot group round payload exercising compactBotRound)
    seq += 1;
    const isBotRound = round % 4 === 0;
    const botRoundPayload = isBotRound
      ? `${JSON.stringify({
        replies: Array.from({ length: 6 }, (_, bIdx) => ({
          botId: `bot-${bIdx}`,
          name: `Agent-${bIdx}`,
          kind: 'reply',
          status: 'ok',
          text: createSeededText(700, rng),
          duration: 120 + bIdx * 15,
          names: ['alpha', 'beta', 'gamma'],
          claims: [`claim-${round}-${bIdx}`],
          presented: [{ path: `docs/report-${bIdx}.md`, description: createSeededText(90, rng), seq: bIdx }],
          changes: { sessionId: 'sess-compact-perf', turn: round, count: bIdx + 1 },
        })),
        passed: 6,
        failed: 0,
      })}\n\n[save-token #round-${round}]`
      : createSeededText(2400, rng);

    records.push({
      type: 'event',
      view: { view: { title: isBotRound ? 'ds-bot-round' : 'workspace-read' } },
      event: {
        seq,
        type: 'tool/result',
        data: {
          output: botRoundPayload,
          rawOutput: createSeededText(1400, rng),
          content: [
            { type: 'text', text: botRoundPayload },
            { type: 'text', text: createSeededText(900, rng) },
            { type: 'text', text: createSeededText(900, rng), isError: round % 10 === 0 },
          ],
        },
      },
    });
  }

  return {
    type: 'snapshot',
    cursor: seq,
    hasMore: false,
    records,
    totalRounds,
    recordCount: records.length,
  };
}

export function buildHistoryCacheFixtures(seed = 0x20260403) {
  const rng = createSeededRng(seed);
  const recordCount = 120;

  const remoteRecords = [];
  const codexRecords = [];
  const acpEvents = [];

  for (let seq = 1; seq <= recordCount; seq += 1) {
    const text = createSeededText(220, rng);
    const event = {
      seq,
      type: seq % 2 === 0 ? 'assistant/message' : 'user/message',
      timestamp: 1_770_000_000_000 + seq * 500,
      data: {
        id: `cache-evt-${seq}`,
        content: [{ type: 'text', text }],
      },
    };
    remoteRecords.push({ type: 'event', event });
    codexRecords.push({ type: 'event', event: { ...event, data: { ...event.data } } });
    acpEvents.push({ type: 'event', event: { ...event, data: { ...event.data } } });
  }

  const remoteSnapshot = {
    type: 'snapshot',
    header: { id: 'remote-sess-1', version: 3 },
    cursor: recordCount,
    hasMore: false,
    assistantStream: { revision: 3, active: false },
    projections: {
      asOfSeq: recordCount,
      values: { title: 'Perf Cache Session', status: 'idle' },
    },
    records: remoteRecords,
  };

  const remoteNextEvent = {
    type: 'event',
    event: {
      seq: recordCount + 1,
      type: 'assistant/message',
      timestamp: 1_770_000_100_000,
      data: { id: `cache-evt-${recordCount + 1}`, content: [{ type: 'text', text: createSeededText(180, rng) }] },
    },
  };

  const codexPage = {
    header: { id: 'codex-thread-1', version: 3 },
    cursor: recordCount,
    hasMore: false,
    records: codexRecords,
  };

  const acpHistory = {
    events: acpEvents,
    blank: false,
    hydrated: true,
    title: 'Perf ACP Session',
    hostUpdatedAt: 1_770_000_090_000,
    selectedModel: { provider: 'anthropic', model: 'claude-sonnet' },
  };

  const acpNextEvent = {
    type: 'event',
    event: {
      seq: recordCount + 1,
      type: 'assistant/message',
      timestamp: 1_770_000_100_500,
      data: { id: `acp-evt-${recordCount + 1}`, content: [{ type: 'text', text: createSeededText(180, rng) }] },
    },
  };

  const acpNextMetadata = {
    blank: false,
    hydrated: true,
    title: 'Perf ACP Session',
    hostUpdatedAt: 1_770_000_100_500,
    selectedModel: { provider: 'anthropic', model: 'claude-sonnet' },
  };

  return {
    recordCount,
    remoteSnapshot,
    remoteNextEvent,
    codexPage,
    acpHistory,
    acpNextEvent,
    acpNextMetadata,
  };
}

export function buildTerminalOutputFixture(seed = 0x20260404) {
  const rng = createSeededRng(seed);
  const lineCount = 1000;
  const lines = [];
  const colors = ['31', '32', '33', '34', '35', '36'];
  for (let i = 0; i < lineCount; i += 1) {
    const color = colors[i % colors.length];
    const prefix = `\x1b[1;${color}m[${String(i + 1).padStart(4, '0')}]\x1b[0m `;
    const body = createSeededText(180, rng);
    lines.push(`${prefix}${body}\r\n`);
  }
  // Split into deterministic 16 KiB-ish chunks to match real PTY streaming.
  const fullText = lines.join('');
  const chunkSize = 16 * 1024;
  const chunks = [];
  for (let offset = 0; offset < fullText.length; offset += chunkSize) {
    chunks.push(fullText.slice(offset, offset + chunkSize));
  }
  return {
    lineCount,
    chunks,
    byteLength: Buffer.byteLength(fullText, 'utf8'),
  };
}

const PERF_HOST_DEVICE_ID = '00000000-0000-4000-8000-000000000001';

export function buildStoreStateFixture(account, password, tokenCount = 16384, seed = 0x20260405) {
  const saltBytes = createSeededBytes(32, seed);
  const salt = Buffer.from(saltBytes).toString('base64url');
  const verifier = scryptSync(password, salt, 32).toString('hex');
  const identityKey = Buffer.from(createSeededBytes(32, seed + 1)).toString('base64url');
  const deviceId = PERF_HOST_DEVICE_ID;
  const expires = Date.now() + 30 * 86400_000;

  const tokens = {};
  for (let i = 0; i < tokenCount; i += 1) {
    const digest = createHash('sha256').update(`perf-token-${seed}-${i}`).digest('hex');
    tokens[digest] = {
      kind: i % 2 === 0 ? 'access' : 'refresh',
      deviceId,
      expires: expires + (i % 1000),
      used: false,
    };
  }

  return {
    version: 1,
    account,
    salt,
    verifier,
    devices: {
      [deviceId]: {
        descriptor: {
          deviceId,
          name: 'Perf Benchmark Host',
          role: 'host',
          platform: 'linux',
          identityKey,
          clientVersion: '0.6.10',
          harnessVersion: '0.2.3',
        },
        revoked: false,
        lastSeenAt: 1_770_000_000_000,
      },
    },
    tokens,
  };
}

// --- Individual Benchmark Runners ---

async function runClientPluginBundleSize(repoRoot) {
  const relPath = 'packages/plugin/dist/client.github.js';
  const absPath = resolve(repoRoot, relPath);
  if (!existsSync(absPath)) {
    throw new Error(`Committed bundle not found: ${relPath}`);
  }
  const raw = readFileSync(absPath);
  const gzipped = gzipSync(raw, { level: 9 });
  const kib = roundMetric(gzipped.byteLength / 1024, 1);
  return {
    id: 'client-plugin-bundle-size',
    unit: 'KiB',
    value: kib,
    median: kib,
    p95: kib,
    min: kib,
    max: kib,
    iqrPct: 0,
    params: {
      file: relPath,
      rawBytes: raw.byteLength,
      gzipLevel: 9,
      gzipBytes: gzipped.byteLength,
    },
  };
}

async function runNoiseSecureThroughput(repoRoot, { warmupRounds, sampleRounds }) {
  const [{ SecureMessageCodec, SECURE_FRAGMENT_CHUNK_BYTES }, { NoiseIkSession, createNoisePrologue, generateKeyPair }] = await Promise.all([
    importRepoTsModule(repoRoot, 'packages/protocol/src/index.ts'),
    importRepoTsModule(repoRoot, 'packages/crypto/src/index.ts'),
  ]);

  const payloadBytes = 4 * 1024 * 1024;
  const payloadMiB = payloadBytes / (1024 * 1024);
  const payload = createSeededBytes(payloadBytes, 0x1001);

  const initKeys = generateKeyPair(createSeededBytes(32, 0x1002));
  const respKeys = generateKeyPair(createSeededBytes(32, 0x1003));
  const prologue = createNoisePrologue('perf-conn-1', 'host-perf-1', 'client-perf-1');

  let initRngCounter = 0;
  let respRngCounter = 0;
  const initiator = new NoiseIkSession({
    role: 'initiator',
    localPrivateKey: initKeys.privateKey,
    localPublicKey: initKeys.publicKey,
    remotePublicKey: respKeys.publicKey,
    prologue,
    random: (len) => createSeededBytes(len, 0x2000 + (initRngCounter += 1)),
  });
  const responder = new NoiseIkSession({
    role: 'responder',
    localPrivateKey: respKeys.privateKey,
    localPublicKey: respKeys.publicKey,
    remotePublicKey: initKeys.publicKey,
    prologue,
    random: (len) => createSeededBytes(len, 0x3000 + (respRngCounter += 1)),
  });

  const txCodec = new SecureMessageCodec();
  const rxCodec = new SecureMessageCodec();

  try {
    responder.readHandshake(initiator.writeHandshake());
    initiator.readHandshake(responder.writeHandshake());

    const batchIters = 4;
    const runSingle = () => {
      const fragments = txCodec.encode(payload);
      let reassembled;
      for (let i = 0; i < fragments.length; i += 1) {
        const ct = initiator.encrypt(fragments[i]);
        const pt = responder.decrypt(ct);
        reassembled = rxCodec.decode(pt);
      }
      if (!reassembled || reassembled.byteLength !== payloadBytes) {
        throw new Error(`Noise + SecureMessageCodec round-trip mismatch (got ${reassembled?.byteLength ?? 0} bytes).`);
      }
    };

    const runOneRound = () => {
      const t0 = performance.now();
      for (let b = 0; b < batchIters; b += 1) runSingle();
      const elapsedMs = performance.now() - t0;
      return (payloadMiB * batchIters) / (Math.max(elapsedMs, 1e-6) / 1000);
    };

    const effectiveWarmup = warmupRounds >= 3 ? Math.max(warmupRounds, 12) : warmupRounds;
    for (let i = 0; i < effectiveWarmup; i += 1) runOneRound();
    maybeRunGc();
    const samples = [];
    for (let i = 0; i < sampleRounds; i += 1) samples.push(runOneRound());

    return {
      id: 'noise-secure-throughput-mb-s',
      unit: 'MiB/s',
      ...summarizeSamples(samples, 2),
      params: {
        payloadBytes,
        fragmentBytes: SECURE_FRAGMENT_CHUNK_BYTES,
        batchIters,
        warmupRounds: effectiveWarmup,
        sampleRounds,
      },
    };
  } finally {
    initiator.destroy();
    responder.destroy();
    txCodec.reset();
    rxCodec.reset();
  }
}

async function runRtcChunkThroughput(repoRoot, { warmupRounds, sampleRounds }) {
  const { RtcChunkCodec, RTC_CHUNK_PAYLOAD_BYTES } = await importRepoTsModule(
    repoRoot,
    'packages/webrtc/src/rtc-chunking.ts',
  );

  const payloadBytes = 4 * 1024 * 1024;
  const payloadMiB = payloadBytes / (1024 * 1024);
  const payload = createSeededBytes(payloadBytes, 0x1010);

  const tx = new RtcChunkCodec();
  const rx = new RtcChunkCodec();

  try {
    const batchIters = 12;
    const runSingle = () => {
      const frames = tx.encode(payload);
      let reassembled;
      for (let i = 0; i < frames.length; i += 1) {
        reassembled = rx.decode(frames[i]);
      }
      if (!reassembled || reassembled.byteLength !== payloadBytes) {
        throw new Error(`RtcChunkCodec round-trip mismatch (got ${reassembled?.byteLength ?? 0} bytes).`);
      }
    };

    const runOneRound = () => {
      const t0 = performance.now();
      for (let b = 0; b < batchIters; b += 1) runSingle();
      const elapsedMs = performance.now() - t0;
      return (payloadMiB * batchIters) / (Math.max(elapsedMs, 1e-6) / 1000);
    };

    for (let i = 0; i < warmupRounds; i += 1) runOneRound();
    maybeRunGc();
    const samples = [];
    for (let i = 0; i < sampleRounds; i += 1) samples.push(runOneRound());

    return {
      id: 'rtc-chunk-throughput-mb-s',
      unit: 'MiB/s',
      ...summarizeSamples(samples, 2),
      params: {
        payloadBytes,
        chunkBytes: RTC_CHUNK_PAYLOAD_BYTES,
        batchIters,
        warmupRounds,
        sampleRounds,
      },
    };
  } finally {
    tx.reset();
    rx.reset();
  }
}

async function runWireJsonLarge(repoRoot, { warmupRounds, sampleRounds }) {
  const { parseWireJson, parseRemoteMessage } = await importRepoTsModule(
    repoRoot,
    'packages/protocol/src/index.ts',
  );

  const fixture = buildLargeWireJsonFixture();

  const batchIters = 4;
  const runOneRound = () => {
    const t0 = performance.now();
    for (let b = 0; b < batchIters; b += 1) {
      const parsed = parseRemoteMessage(parseWireJson(fixture.bytes));
      if (parsed.type !== 'rpc.response') {
        throw new Error(`Unexpected parsed message type: ${String(parsed.type)}`);
      }
    }
    return (performance.now() - t0) / batchIters;
  };

  for (let i = 0; i < warmupRounds; i += 1) runOneRound();
  maybeRunGc();
  const samples = [];
  for (let i = 0; i < sampleRounds; i += 1) samples.push(runOneRound());

  return {
    id: 'wire-json-large-ms',
    unit: 'ms',
    ...summarizeSamples(samples, 2),
    params: {
      payloadBytes: fixture.byteLength,
      recordCount: fixture.recordCount,
      batchIters,
      warmupRounds,
      sampleRounds,
    },
  };
}

async function runCompactHistory(repoRoot, { warmupRounds, sampleRounds }) {
  const { compactHistory } = await importRepoTsModule(
    repoRoot,
    'packages/plugin/src/compact-history.ts',
  );

  const fixture = buildLongSessionFixture();

  const batchIters = 15;
  const runOneRound = () => {
    const t0 = performance.now();
    for (let b = 0; b < batchIters; b += 1) {
      const projected = compactHistory(fixture);
      if (!projected || !Array.isArray(projected.records) || projected.records.length !== fixture.recordCount) {
        throw new Error('compactHistory returned unexpected record count.');
      }
    }
    return (performance.now() - t0) / batchIters;
  };

  for (let i = 0; i < warmupRounds; i += 1) runOneRound();
  maybeRunGc();
  const samples = [];
  for (let i = 0; i < sampleRounds; i += 1) samples.push(runOneRound());

  return {
    id: 'compact-history-ms',
    unit: 'ms',
    ...summarizeSamples(samples, 2),
    params: {
      rounds: fixture.totalRounds,
      recordCount: fixture.recordCount,
      batchIters,
      warmupRounds,
      sampleRounds,
    },
  };
}

async function runHistoryCacheOp(repoRoot, { warmupRounds, sampleRounds }) {
  const {
    RemoteSessionHistoryCache,
    CodexSessionHistoryCache,
    AcpSessionHistoryCache,
  } = await importRepoTsModule(repoRoot, 'packages/plugin/src/session-history-cache.ts');

  const fixtures = buildHistoryCacheFixtures();
  const opsPerRound = 9;
  const batchIters = 20;
  const remoteCache = new RemoteSessionHistoryCache();
  const codexCache = new CodexSessionHistoryCache();
  const acpCache = new AcpSessionHistoryCache();
  const client = { id: 'client-perf-1' };
  const sessionId = 'remote-sess-1';
  const threadId = 'codex-thread-1';
  const acpSessionId = 'acp-sess-1';
  const pageSpec = { maxMessages: 50 };

  const runOneRound = () => {
    const t0 = performance.now();
    for (let b = 0; b < batchIters; b += 1) {
      remoteCache.clear();
      codexCache.clear();
      acpCache.clear();

      // 1-4: RemoteSessionHistoryCache write, read/clone, append event, slice page
      remoteCache.recordFollowSnapshot(client, sessionId, fixtures.remoteSnapshot);
      const gotRemote = remoteCache.getFollowSnapshot(client, sessionId);
      remoteCache.recordFollowFrame(client, sessionId, fixtures.remoteNextEvent);
      const sliced = remoteCache.slicePageFromSnapshot(client, sessionId, { maxMessages: 20 });

      // 5-6: CodexSessionHistoryCache write & read/clone
      codexCache.setPage(threadId, 'v3', pageSpec, fixtures.codexPage, 1_770_000_090_000);
      const gotCodex = codexCache.getFreshPage(threadId, 'v3', pageSpec, 1_770_000_090_000);

      // 7-9: AcpSessionHistoryCache write, read/clone, appendEvent
      const version = acpCache.set(acpSessionId, fixtures.acpHistory);
      const gotAcp = acpCache.getFresh(acpSessionId);
      const nextVersion = acpCache.appendEvent(
        acpSessionId,
        fixtures.acpNextEvent,
        fixtures.acpNextMetadata,
        version,
        fixtures.recordCount,
        1,
        fixtures.recordCount,
      );

      if (!gotRemote || !sliced || !gotCodex || !gotAcp || nextVersion === false) {
        throw new Error('History cache benchmark operation returned unexpected empty/false result.');
      }
    }
    const elapsedUs = (performance.now() - t0) * 1000;
    remoteCache.clear();
    codexCache.clear();
    acpCache.clear();

    return elapsedUs / (opsPerRound * batchIters);
  };

  for (let i = 0; i < warmupRounds; i += 1) runOneRound();
  maybeRunGc();
  const samples = [];
  for (let i = 0; i < sampleRounds; i += 1) samples.push(runOneRound());

  return {
    id: 'history-cache-op-us',
    unit: 'us',
    ...summarizeSamples(samples, 2),
    params: {
      recordCount: fixtures.recordCount,
      opsPerRound,
      batchIters,
      warmupRounds,
      sampleRounds,
    },
  };
}

async function runHostColdImport(repoRoot, { warmupRounds, sampleRounds }) {
  const relPath = 'packages/plugin/dist/index.js';
  const absPath = resolve(repoRoot, relPath);
  if (!existsSync(absPath)) {
    throw new Error(`Committed host bundle not found: ${relPath}`);
  }
  const targetUrl = pathToFileURL(absPath).href;
  const childCode = [
    'const t0 = performance.now();',
    'await import(process.argv[1]);',
    'const dt = performance.now() - t0;',
    'process.stdout.write(String(dt));',
    'process.exit(0);',
  ].join(' ');

  const runOneRound = () => {
    const out = execFileSync(
      process.execPath,
      ['--input-type=module', '-e', childCode, targetUrl],
      {
        cwd: repoRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, NODE_NO_WARNINGS: '1' },
      },
    ).trim();
    const ms = Number(out);
    if (!Number.isFinite(ms) || ms <= 0) {
      throw new Error(`Invalid cold import duration from subprocess: ${JSON.stringify(out)}`);
    }
    return ms;
  };

  for (let i = 0; i < warmupRounds; i += 1) runOneRound();
  const samples = [];
  for (let i = 0; i < sampleRounds; i += 1) samples.push(runOneRound());

  return {
    id: 'host-cold-import-ms',
    unit: 'ms',
    ...summarizeSamples(samples, 2),
    params: {
      file: relPath,
      warmupRounds,
      sampleRounds,
    },
  };
}

async function runTerminalSnapshot(repoRoot, { warmupRounds, sampleRounds }) {
  const { RemoteTerminalController, RemoteTerminalState } = await importRepoTsModule(
    repoRoot,
    'packages/plugin/src/remote-terminal-controller.ts',
  );

  const fixture = buildTerminalOutputFixture();

  const runOneRound = async (roundIdx) => {
    const state = new RemoteTerminalState();
    let resolveDrained;
    let resolveTerminated;
    const drained = new Promise((res) => { resolveDrained = res; });
    const terminated = new Promise((res) => { resolveTerminated = res; });

    const spawner = async () => ({
      output: (async function* () {
        for (const chunk of fixture.chunks) {
          yield chunk;
        }
        resolveDrained();
        await terminated;
      })(),
      completed: terminated.then(() => ({ exitCode: 0 })),
      write: async () => {},
      resize: async () => {},
      terminate: async () => { resolveTerminated(); },
    });
    spawner.shells = async () => [{ name: 'perf-shell', path: '/bin/sh', args: [] }];

    const controller = new RemoteTerminalController(
      state,
      spawner,
      () => true,
      (code, message) => Object.assign(new Error(message), { code }),
    );
    const ac = new AbortController();
    const sessionId = 'term-perf-session';
    const termId = `term-${roundIdx}`;

    try {
      const t0 = performance.now();
      await controller.call(
        'terminal/create',
        sessionId,
        repoRoot,
        { request: { id: termId, cols: 120, rows: 40 } },
        ac.signal,
      );
      await drained;
      const stream = await controller.open(
        'terminal/follow',
        sessionId,
        { id: termId, attachmentId: `att-${roundIdx}` },
        ac.signal,
      );
      const iterator = stream[Symbol.asyncIterator]();
      const first = await iterator.next();
      const elapsedMs = performance.now() - t0;

      const frame = first.value;
      if (!frame || frame.type !== 'snapshot' || typeof frame.screen !== 'string' || frame.screen.length === 0) {
        throw new Error('RemoteTerminalController did not yield a valid snapshot frame.');
      }
      const snapshotBytes = Buffer.byteLength(frame.screen, 'utf8');
      if (snapshotBytes > 256 * 1024) {
        throw new Error(`Terminal snapshot exceeded 256 KiB limit (${snapshotBytes} bytes).`);
      }
      return elapsedMs;
    } finally {
      ac.abort();
      controller.closeAll();
      resolveTerminated();
      await state.dispose();
    }
  };

  for (let i = 0; i < warmupRounds; i += 1) await runOneRound(i);
  const samples = [];
  for (let i = 0; i < sampleRounds; i += 1) samples.push(await runOneRound(warmupRounds + i));

  return {
    id: 'terminal-snapshot-ms',
    unit: 'ms',
    ...summarizeSamples(samples, 2),
    params: {
      lines: fixture.lineCount,
      inputBytes: fixture.byteLength,
      maxSnapshotBytes: 256 * 1024,
      warmupRounds,
      sampleRounds,
    },
  };
}

async function runServerStoreSave(repoRoot, { warmupRounds, sampleRounds }) {
  const protocolDist = resolve(repoRoot, 'packages/protocol/dist/index.js');
  if (!existsSync(protocolDist)) {
    throw new Error(
      'Missing packages/protocol/dist/index.js required by apps/server/src/store.ts. '
      + 'Run `pnpm --filter @dsh-remote/protocol build` (or `pnpm --filter \'./packages/**\' -r build`) first.',
    );
  }

  const { Store } = await importRepoTsModule(repoRoot, 'apps/server/src/store.ts');
  const tokenCount = 16384;
  const account = 'perf-account';
  const password = 'perf-password-fixed';
  const stateFixture = buildStoreStateFixture(account, password, tokenCount);

  const tempDir = mkdtempSync(join(tmpdir(), 'dsh-perf-store-'));
  const stateFile = join(tempDir, 'state.json');

  try {
    writeFileSync(stateFile, JSON.stringify(stateFixture), { mode: 0o600 });
    const store = new Store(stateFile, account, password);

    const savesPerRound = 5;
    const runOneRound = async () => {
      const histogram = monitorEventLoopDelay({ resolution: 1 });
      histogram.enable();
      let syncDispatchMs = 0;
      try {
        for (let b = 0; b < savesPerRound; b += 1) {
          const t0 = performance.now();
          store.touch(PERF_HOST_DEVICE_ID);
          syncDispatchMs += performance.now() - t0;
          await store.flush();
        }
      } finally {
        histogram.disable();
      }
      // Use p95 event-loop delay across the burst (much less sensitive to single OS scheduling preemptions than raw max)
      // bounded below by average synchronous touch() dispatch duration.
      const p95DelayMs = histogram.count > 0 ? histogram.percentile(95) / 1e6 : 0;
      return Math.max(p95DelayMs, syncDispatchMs / savesPerRound);
    };

    for (let i = 0; i < warmupRounds; i += 1) await runOneRound();
    maybeRunGc();
    const samples = [];
    for (let i = 0; i < sampleRounds; i += 1) samples.push(await runOneRound());

    return {
      id: 'server-store-save-ms',
      unit: 'ms',
      ...summarizeSamples(samples, 2),
      params: {
        tokenCount,
        savesPerRound,
        monitorResolutionMs: 1,
        statistic: 'p95-event-loop-delay-ms',
        warmupRounds,
        sampleRounds,
      },
    };
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

const BENCHMARK_RUNNERS = {
  'client-plugin-bundle-size': runClientPluginBundleSize,
  'noise-secure-throughput-mb-s': runNoiseSecureThroughput,
  'rtc-chunk-throughput-mb-s': runRtcChunkThroughput,
  'wire-json-large-ms': runWireJsonLarge,
  'compact-history-ms': runCompactHistory,
  'history-cache-op-us': runHistoryCacheOp,
  'host-cold-import-ms': runHostColdImport,
  'terminal-snapshot-ms': runTerminalSnapshot,
  'server-store-save-ms': runServerStoreSave,
};

// --- Metadata, Orchestration & CLI ---

function readGitMetadata(repoRoot) {
  const safeGit = (args) => {
    try {
      return execFileSync('git', args, {
        cwd: repoRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim();
    } catch {
      return 'unknown';
    }
  };
  return {
    commit: safeGit(['rev-parse', 'HEAD']),
    branch: safeGit(['rev-parse', '--abbrev-ref', 'HEAD']),
  };
}

export async function runPerfBenchmarks({
  repoRoot = DEFAULT_ROOT,
  warmupRounds = DEFAULT_WARMUP_ROUNDS,
  sampleRounds = DEFAULT_SAMPLE_ROUNDS,
  only = null,
} = {}) {
  if (!Number.isInteger(warmupRounds) || warmupRounds < 0) {
    throw new Error(`Invalid warmupRounds: ${String(warmupRounds)}`);
  }
  if (!Number.isInteger(sampleRounds) || sampleRounds < 1) {
    throw new Error(`Invalid sampleRounds: ${String(sampleRounds)}`);
  }

  let selectedIds = [...METRIC_IDS];
  if (Array.isArray(only) && only.length > 0) {
    const unknown = only.filter((id) => !METRIC_ID_SET.has(id));
    if (unknown.length > 0) {
      throw new Error(`Unknown metric ID(s): ${unknown.join(', ')}. Valid IDs: ${METRIC_IDS.join(', ')}`);
    }
    const onlySet = new Set(only);
    selectedIds = METRIC_IDS.filter((id) => onlySet.has(id));
  }

  const git = readGitMetadata(repoRoot);
  const metrics = {};

  for (const id of selectedIds) {
    const runner = BENCHMARK_RUNNERS[id];
    metrics[id] = await runner(repoRoot, { warmupRounds, sampleRounds });
  }

  return {
    metadata: {
      loopId: LOOP_ID,
      commit: git.commit,
      branch: git.branch,
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      timestamp: new Date().toISOString(),
      warmupRounds,
      sampleRounds,
    },
    metrics,
  };
}

export function parseCliArgs(argv) {
  const options = {
    out: DEFAULT_OUTPUT_REL,
    only: null,
    compare: null,
    warmupRounds: DEFAULT_WARMUP_ROUNDS,
    sampleRounds: DEFAULT_SAMPLE_ROUNDS,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '--out') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) throw new Error('Missing value for --out');
      options.out = next;
      i += 1;
    } else if (arg.startsWith('--out=')) {
      options.out = arg.slice('--out='.length);
      if (!options.out) throw new Error('Missing value for --out');
    } else if (arg === '--compare') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) throw new Error('Missing value for --compare');
      options.compare = next;
      i += 1;
    } else if (arg.startsWith('--compare=')) {
      options.compare = arg.slice('--compare='.length);
      if (!options.compare) throw new Error('Missing value for --compare');
    } else if (arg === '--only') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) throw new Error('Missing value for --only');
      options.only = next.split(',').map((s) => s.trim()).filter(Boolean);
      i += 1;
    } else if (arg.startsWith('--only=')) {
      options.only = arg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (arg === '--warmup') {
      const next = argv[i + 1];
      if (!next) throw new Error('Missing value for --warmup');
      options.warmupRounds = Number.parseInt(next, 10);
      i += 1;
    } else if (arg.startsWith('--warmup=')) {
      options.warmupRounds = Number.parseInt(arg.slice('--warmup='.length), 10);
    } else if (arg === '--samples') {
      const next = argv[i + 1];
      if (!next) throw new Error('Missing value for --samples');
      options.sampleRounds = Number.parseInt(next, 10);
      i += 1;
    } else if (arg.startsWith('--samples=')) {
      options.sampleRounds = Number.parseInt(arg.slice('--samples='.length), 10);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
}

export function formatSummaryTable(report) {
  const { metadata, metrics } = report;
  const lines = [];
  lines.push(`=== Performance Benchmark Suite (Loop ${metadata.loopId}) ===`);
  lines.push(
    `Commit: ${metadata.commit.slice(0, 12)} (${metadata.branch}) | Node: ${metadata.nodeVersion} | ${metadata.platform}/${metadata.arch} | Warmup: ${metadata.warmupRounds}, Samples: ${metadata.sampleRounds}`,
  );
  lines.push('');
  lines.push(
    `${'Metric'.padEnd(30)} | ${'Value'.padStart(10)} | ${'Unit'.padEnd(5)} | ${'P95'.padStart(10)} | ${'IQR%'.padStart(6)} | ${'Min'.padStart(10)} | ${'Max'.padStart(10)}`,
  );
  lines.push(
    `${'-'.repeat(30)}-+-${'-'.repeat(10)}-+-${'-'.repeat(5)}-+-${'-'.repeat(10)}-+-${'-'.repeat(6)}-+-${'-'.repeat(10)}-+-${'-'.repeat(10)}`,
  );
  for (const m of Object.values(metrics)) {
    const iqrStr = typeof m.iqrPct === 'number' ? `${m.iqrPct}%` : '-';
    lines.push(
      `${m.id.padEnd(30)} | ${String(m.value).padStart(10)} | ${m.unit.padEnd(5)} | ${String(m.p95).padStart(10)} | ${iqrStr.padStart(6)} | ${String(m.min).padStart(10)} | ${String(m.max).padStart(10)}`,
    );
  }
  return lines.join('\n');
}

export function formatComparisonTable(rows) {
  const lines = [];
  lines.push('=== Same-Host A/B Comparison (5% Gate + IQR Guard) ===');
  lines.push(
    `${'Metric'.padEnd(30)} | ${'Base'.padStart(10)} | ${'Curr'.padStart(10)} | ${'Unit'.padEnd(5)} | ${'Gain%'.padStart(8)} | ${'MaxIQR'.padStart(6)} | Verdict`,
  );
  lines.push(
    `${'-'.repeat(30)}-+-${'-'.repeat(10)}-+-${'-'.repeat(10)}-+-${'-'.repeat(5)}-+-${'-'.repeat(8)}-+-${'-'.repeat(6)}-+-------------`,
  );
  for (const r of rows) {
    const sign = r.improvementPct > 0 ? '+' : '';
    const iqrStr = typeof r.maxIqrPct === 'number' ? `${r.maxIqrPct}%` : '-';
    lines.push(
      `${r.id.padEnd(30)} | ${String(r.baseline).padStart(10)} | ${String(r.current).padStart(10)} | ${r.unit.padEnd(5)} | ${`${sign}${r.improvementPct}%`.padStart(8)} | ${iqrStr.padStart(6)} | ${r.verdict}`,
    );
  }
  return lines.join('\n');
}

function printUsage() {
  console.log([
    'Usage: node .stitch/perf-benchmark.mjs [options]',
    '',
    'Options:',
    `  --out <path>            Output JSON report path (default: ${DEFAULT_OUTPUT_REL})`,
    '  --compare <path>        Compare current results against a same-host baseline JSON report',
    '  --only <id1,id2,...>    Run only the specified metric IDs',
    `  --warmup <n>            Warmup rounds per timed benchmark (default: ${DEFAULT_WARMUP_ROUNDS})`,
    `  --samples <n>           Sampled rounds per timed benchmark (default: ${DEFAULT_SAMPLE_ROUNDS})`,
    '  --json                  Print raw JSON report to stdout',
    '  --help, -h              Show this help message',
    '',
    `Available metric IDs: ${METRIC_IDS.join(', ')}`,
  ].join('\n'));
}

function isDirectCliInvocation() {
  if (!process.argv[1]) return false;
  return resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
}

if (isDirectCliInvocation()) {
  const startedAt = Date.now();
  const options = parseCliArgs(process.argv.slice(2));
  if (options.help) {
    printUsage();
    process.exit(0);
  }

  const report = await runPerfBenchmarks({
    repoRoot: DEFAULT_ROOT,
    warmupRounds: options.warmupRounds,
    sampleRounds: options.sampleRounds,
    only: options.only,
  });

  if (options.compare) {
    const baselinePath = resolve(DEFAULT_ROOT, options.compare);
    const baselineReport = JSON.parse(readFileSync(baselinePath, 'utf8'));
    report.comparison = compareBenchmarkReports(baselineReport, report);
  }

  const outputPath = resolve(DEFAULT_ROOT, options.out);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatSummaryTable(report));
    if (report.comparison) {
      console.log('');
      console.log(formatComparisonTable(report.comparison));
    }
    console.log('');
    console.log(`Report written to ${toPosixPath(relative(DEFAULT_ROOT, outputPath))} in ${elapsedSec}s.`);
  }
}
