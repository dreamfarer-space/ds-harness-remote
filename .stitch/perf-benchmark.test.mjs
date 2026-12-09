import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SAMPLE_ROUNDS,
  DEFAULT_WARMUP_ROUNDS,
  LOOP_ID,
  METRIC_IDS,
  buildHistoryCacheFixtures,
  buildLargeWireJsonFixture,
  buildLongSessionFixture,
  buildStoreStateFixture,
  buildTerminalOutputFixture,
  compareBenchmarkReports,
  createSeededBytes,
  createSeededRng,
  formatComparisonTable,
  formatSummaryTable,
  parseCliArgs,
  percentile,
  roundMetric,
  runPerfBenchmarks,
  summarizeSamples,
} from './perf-benchmark.mjs';

const REPO_ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));

void describe('.stitch/perf-benchmark.mjs', () => {
  void it('exposes all 9 loop metrics with deterministic default round counts', () => {
    assert.equal(LOOP_ID, 'epk91HSEThA');
    assert.equal(DEFAULT_WARMUP_ROUNDS, 5);
    assert.equal(DEFAULT_SAMPLE_ROUNDS, 21);
    assert.deepEqual(METRIC_IDS, [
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
  });

  void it('generates deterministic seeded bytes and fixtures across repeated invocations', () => {
    const rngA = createSeededRng(12345);
    const rngB = createSeededRng(12345);
    for (let i = 0; i < 10; i += 1) {
      assert.equal(rngA(), rngB());
    }

    const bytesA = createSeededBytes(65, 999);
    const bytesB = createSeededBytes(65, 999);
    assert.equal(bytesA.byteLength, 65);
    assert.deepEqual(bytesA, bytesB);

    const wireA = buildLargeWireJsonFixture();
    const wireB = buildLargeWireJsonFixture();
    assert.equal(wireA.byteLength, wireB.byteLength);
    assert.ok(wireA.byteLength >= 2 * 1024 * 1024, `expected >= 2 MiB, got ${wireA.byteLength}`);
    assert.equal(wireA.jsonText, wireB.jsonText);

    const sessionA = buildLongSessionFixture();
    const sessionB = buildLongSessionFixture();
    assert.equal(sessionA.recordCount, sessionB.recordCount);
    assert.deepEqual(sessionA.records[3], sessionB.records[3]);

    const cacheA = buildHistoryCacheFixtures();
    const cacheB = buildHistoryCacheFixtures();
    assert.equal(cacheA.recordCount, cacheB.recordCount);
    assert.deepEqual(cacheA.remoteSnapshot.records[0], cacheB.remoteSnapshot.records[0]);

    const termA = buildTerminalOutputFixture();
    const termB = buildTerminalOutputFixture();
    assert.equal(termA.lineCount, 1000);
    assert.equal(termA.byteLength, termB.byteLength);
    assert.deepEqual(termA.chunks, termB.chunks);

    const storeA = buildStoreStateFixture('acct', 'pass', 16);
    const storeB = buildStoreStateFixture('acct', 'pass', 16);
    assert.equal(Object.keys(storeA.tokens).length, 16);
    assert.equal(storeA.salt, storeB.salt);
    assert.equal(storeA.verifier, storeB.verifier);
    assert.deepEqual(Object.keys(storeA.tokens), Object.keys(storeB.tokens));
  });

  void it('computes median, p95, min, max, and rounding accurately', () => {
    assert.equal(roundMetric(12.345, 1), 12.3);
    assert.equal(roundMetric(12.35, 1), 12.4);
    assert.equal(roundMetric(12.345, 2), 12.35);
    assert.throws(() => roundMetric(Number.NaN, 2), /finite/i);

    assert.equal(percentile([42], 50), 42);
    assert.equal(percentile([42], 95), 42);
    assert.equal(percentile([10, 20, 30, 40], 50), 25);
    assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21], 50), 11);
    assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21], 95), 20);
    assert.throws(() => percentile([], 50), /empty/i);

    const summary = summarizeSamples([9, 1, 5, 3, 7], 2);
    assert.deepEqual(summary, {
      value: 5,
      median: 5,
      p95: 8.6,
      min: 1,
      max: 9,
      iqrPct: 80,
    });

    const compared = compareBenchmarkReports(
      {
        metrics: {
          'client-plugin-bundle-size': { id: 'client-plugin-bundle-size', unit: 'KiB', value: 116, iqrPct: 0 },
          'noise-secure-throughput-mb-s': { id: 'noise-secure-throughput-mb-s', unit: 'MiB/s', value: 160, iqrPct: 18 },
          'rtc-chunk-throughput-mb-s': { id: 'rtc-chunk-throughput-mb-s', unit: 'MiB/s', value: 500, iqrPct: 4 },
          'wire-json-large-ms': { id: 'wire-json-large-ms', unit: 'ms', value: 20, iqrPct: 3 },
          'compact-history-ms': { id: 'compact-history-ms', unit: 'ms', value: 10, iqrPct: 3 },
        },
      },
      {
        metrics: {
          'client-plugin-bundle-size': { id: 'client-plugin-bundle-size', unit: 'KiB', value: 116, iqrPct: 0 },
          'noise-secure-throughput-mb-s': { id: 'noise-secure-throughput-mb-s', unit: 'MiB/s', value: 172, iqrPct: 14 },
          'rtc-chunk-throughput-mb-s': { id: 'rtc-chunk-throughput-mb-s', unit: 'MiB/s', value: 560, iqrPct: 4 },
          'wire-json-large-ms': { id: 'wire-json-large-ms', unit: 'ms', value: 20.5, iqrPct: 3 },
          'compact-history-ms': { id: 'compact-history-ms', unit: 'ms', value: 12, iqrPct: 3 },
        },
      },
    );
    assert.deepEqual(
      compared.map((r) => [r.id, r.verdict]),
      [
        ['client-plugin-bundle-size', 'UNCHANGED'],
        ['noise-secure-throughput-mb-s', 'INCONCLUSIVE'],
        ['rtc-chunk-throughput-mb-s', 'IMPROVED'],
        ['wire-json-large-ms', 'NOISE'],
        ['compact-history-ms', 'REGRESSED'],
      ],
    );
    const cmpTable = formatComparisonTable(compared);
    assert.ok(cmpTable.includes('Same-Host A/B Comparison'));
    assert.ok(cmpTable.includes('INCONCLUSIVE'));
    assert.ok(cmpTable.includes('IMPROVED'));
  });

  void it('parses CLI flags and fails closed on unknown flags or metric IDs', async () => {
    const parsed = parseCliArgs([
      '--out', 'artifacts/custom.json',
      '--compare', 'artifacts/base.json',
      '--only', 'client-plugin-bundle-size,rtc-chunk-throughput-mb-s',
      '--warmup=2',
      '--samples', '3',
      '--json',
    ]);
    assert.equal(parsed.out, 'artifacts/custom.json');
    assert.equal(parsed.compare, 'artifacts/base.json');
    assert.deepEqual(parsed.only, ['client-plugin-bundle-size', 'rtc-chunk-throughput-mb-s']);
    assert.equal(parsed.warmupRounds, 2);
    assert.equal(parsed.sampleRounds, 3);
    assert.equal(parsed.json, true);

    assert.throws(() => parseCliArgs(['--unknown-flag']), /Unknown argument/i);
    assert.throws(() => parseCliArgs(['--out']), /Missing value/i);
    await assert.rejects(
      () => runPerfBenchmarks({ repoRoot: REPO_ROOT, only: ['non-existent-metric'], warmupRounds: 0, sampleRounds: 1 }),
      /Unknown metric ID/i,
    );
  });

  void it('runs a fast cross-platform smoke benchmark and writes valid JSON output', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'perf-bench-test-'));
    const outFile = join(tempDir, 'smoke.json');
    try {
      const stdout = execFileSync(
        process.execPath,
        [
          join(REPO_ROOT, '.stitch', 'perf-benchmark.mjs'),
          '--only', 'client-plugin-bundle-size,rtc-chunk-throughput-mb-s,compact-history-ms',
          '--warmup', '1',
          '--samples', '1',
          '--out', outFile,
        ],
        {
          cwd: REPO_ROOT,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      );

      assert.ok(stdout.includes('Performance Benchmark Suite'), 'expected summary table header in stdout');
      assert.ok(existsSync(outFile), 'expected JSON report file to be created');

      const report = JSON.parse(readFileSync(outFile, 'utf8'));
      assert.equal(report.metadata.loopId, LOOP_ID);
      assert.equal(report.metadata.warmupRounds, 1);
      assert.equal(report.metadata.sampleRounds, 1);
      assert.equal(report.metadata.nodeVersion, process.version);
      assert.equal(report.metadata.platform, process.platform);
      assert.equal(report.metadata.arch, process.arch);
      assert.ok(typeof report.metadata.commit === 'string' && report.metadata.commit.length > 0);
      assert.ok(typeof report.metadata.timestamp === 'string' && report.metadata.timestamp.length > 0);

      for (const id of ['client-plugin-bundle-size', 'rtc-chunk-throughput-mb-s', 'compact-history-ms']) {
        const m = report.metrics[id];
        assert.ok(m, `missing metric ${id}`);
        assert.equal(typeof m.value, 'number');
        assert.ok(Number.isFinite(m.value) && m.value > 0, `expected positive finite value for ${id}, got ${m.value}`);
        assert.equal(typeof m.median, 'number');
        assert.equal(typeof m.p95, 'number');
        assert.equal(typeof m.min, 'number');
        assert.equal(typeof m.max, 'number');
        assert.ok(m.params && typeof m.params === 'object');
      }

      const table = formatSummaryTable(report);
      assert.ok(table.includes('client-plugin-bundle-size'));
      assert.ok(table.includes('rtc-chunk-throughput-mb-s'));
      assert.ok(table.includes('compact-history-ms'));
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
