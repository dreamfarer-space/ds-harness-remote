import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  APP_CORE_COVERAGE_EXCLUDED_FILES,
  BUILTIN_ORCHESTRATION_BACKENDS,
  CROSS_BACKEND_SESSION_TOOLS,
  METRIC_IDS,
  extractContractAllowlistFiles,
  formatSummaryTable,
  measureAppCoreSharedLogicTestCoverage,
  measureClientCoreModuleTestCoverage,
  measureDefaultRemoteToolsPayload,
  measureOrchestrationBackendParity,
  measureProtocolConformanceVectors,
  measureSecurityBoundaryTestCoverage,
  parseCliArgs,
  parseRuntimeModuleAst,
  runDeterministicMetrics,
} from './metrics.mjs';

const REPO_ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));

void describe('.stitch/metrics.mjs', () => {
  void it('parses runtime exports, excludes type-only imports, and tracks vi.mock targets', () => {
    const ast = parseRuntimeModuleAst(
      'packages/app-core/tests/sample.test.ts',
      [
        "import type { Foo } from '../src/services/type-only'",
        "import { type Bar, realFn } from '../src/services/real'",
        "import { mockedThing } from '../src/services/mocked'",
        "vi.mock('../src/services/mocked', () => ({ mockedThing: () => 1 }))",
        "export interface PureInterface { a: string }",
        "export type PureType = number",
        'export const runtimeVal = realFn(mockedThing)',
      ].join('\n'),
    );

    assert.deepEqual([...ast.declaredRuntimeExports], ['runtimeVal']);
    assert.deepEqual([...ast.mockedSpecifiers], ['../src/services/mocked']);
    assert.deepEqual(
      ast.runtimeImports.map((imp) => [imp.specifier, [...imp.names]]),
      [
        ['../src/services/real', ['realFn']],
        ['../src/services/mocked', ['mockedThing']],
      ],
    );
  });

  void it('parses CLI arguments and fails closed on unknown flags or metric IDs', async () => {
    const parsed = parseCliArgs(['--only', 'protocol-conformance-vectors,default-remote-tools-payload', '--out', 'artifacts/m.json', '--json']);
    assert.deepEqual(parsed.only, ['protocol-conformance-vectors', 'default-remote-tools-payload']);
    assert.equal(parsed.out, 'artifacts/m.json');
    assert.equal(parsed.json, true);

    assert.throws(() => parseCliArgs(['--bad']), /Unknown argument/i);
    assert.throws(() => parseCliArgs(['--out']), /Missing value/i);
    await assert.rejects(
      () => runDeterministicMetrics({ repoRoot: REPO_ROOT, only: ['not-a-metric'] }),
      /Unknown metric ID/i,
    );
  });

  void it('measures protocol conformance vectors across manifest suites and 4 standalone fixtures', () => {
    const m = measureProtocolConformanceVectors(REPO_ROOT);
    assert.equal(m.id, 'protocol-conformance-vectors');
    assert.ok(m.details.manifestSuiteCount >= 15);
    assert.equal(m.details.standaloneFixtureCount, 4);
    assert.equal(m.details.standaloneVectors, 6);
    assert.equal(m.value, m.details.manifestCases + m.details.standaloneVectors);
    assert.ok(m.value >= 153);
  });

  void it('excludes vi.mock-only imports, type-only files, and native/UI exclusions in synthetic app-core layout', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'stitch-metrics-test-'));
    try {
      const write = (rel, content) => {
        const abs = join(tempDir, rel);
        mkdirSync(join(abs, '..'), { recursive: true });
        writeFileSync(abs, content, 'utf8');
      };

      write('packages/app-core/src/services/tested.ts', 'export const tested = () => 1;\n');
      write('packages/app-core/src/services/via-barrel.ts', 'export const viaBarrel = () => 2;\n');
      write('packages/app-core/src/services/barrel/index.ts', "export { viaBarrel } from '../via-barrel';\n");
      write('packages/app-core/src/services/mocked-only.ts', 'export const mockedOnly = () => 3;\n');
      write('packages/app-core/src/services/type-only.ts', 'export interface OnlyType { ok: boolean }\n');
      write('packages/app-core/src/lib/links.ts', "export const URL = 'https://example.com';\n");
      write(
        'packages/app-core/tests/unit.test.ts',
        [
          "import { tested } from '../src/services/tested';",
          "import { viaBarrel } from '../src/services/barrel';",
          "import { mockedOnly } from '../src/services/mocked-only';",
          "vi.mock('../src/services/mocked-only', () => ({ mockedOnly: () => 0 }));",
          'void tested; void viaBarrel; void mockedOnly;',
        ].join('\n'),
      );

      const m = measureAppCoreSharedLogicTestCoverage(tempDir);
      // Denominator: tested.ts, via-barrel.ts, mocked-only.ts (type-only.ts, barrel/index.ts, lib/links.ts excluded)
      assert.equal(m.details.total, 3);
      assert.equal(m.details.coveredDirectOrBarrel, 2);
      assert.deepEqual(m.details.uncoveredDirect, ['packages/app-core/src/services/mocked-only.ts']);
      assert.equal(m.value, 66.7);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  void it('computes reproducible repository-wide metrics identically across back-to-back runs', async () => {
    assert.equal(BUILTIN_ORCHESTRATION_BACKENDS.length, 9);
    assert.equal(CROSS_BACKEND_SESSION_TOOLS.length, 8);
    assert.ok(APP_CORE_COVERAGE_EXCLUDED_FILES.has('packages/app-core/src/lib/links.ts'));
    assert.ok(extractContractAllowlistFiles(REPO_ROOT).length >= 20);

    const staticIds = METRIC_IDS.filter((id) => id !== 'security-contracts-violation-count');
    const runA = await runDeterministicMetrics({ repoRoot: REPO_ROOT, only: staticIds });
    const runB = await runDeterministicMetrics({ repoRoot: REPO_ROOT, only: staticIds });

    for (const id of staticIds) {
      assert.deepEqual(runA.metrics[id], runB.metrics[id], `Metric ${id} drifted between identical runs!`);
    }

    const clientCov = measureClientCoreModuleTestCoverage(REPO_ROOT);
    assert.ok(clientCov.value > 0 && clientCov.value <= 100);

    const parity = await measureOrchestrationBackendParity(REPO_ROOT);
    assert.equal(parity.details.total, 72);
    assert.equal(parity.details.perBackend.harness, '8/8');
    assert.ok(parity.value >= 69.4 && parity.value <= 100);

    const payload = await measureDefaultRemoteToolsPayload(REPO_ROOT);
    assert.equal(payload.details.enabledByDefault, true);
    assert.equal(payload.details.toolCount, 15);
    assert.ok(payload.value > 10000);

    const secCov = measureSecurityBoundaryTestCoverage(REPO_ROOT);
    assert.ok(secCov.details.total >= 30);
    assert.ok(secCov.value > 0 && secCov.value <= 100);

    const table = formatSummaryTable(runA);
    assert.ok(table.includes('Deterministic Stitch Repository Metrics'));
    assert.ok(table.includes('protocol-conformance-vectors'));
    assert.ok(existsSync(join(REPO_ROOT, '.stitch/metrics.mjs')));
    assert.ok(readFileSync(join(REPO_ROOT, '.stitch/metrics.mjs'), 'utf8').includes('METRIC_IDS'));
  });
});
