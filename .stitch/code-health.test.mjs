import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  analyzeSingleFile,
  analyzeWorkspaceGraph,
  buildWorkspacePackageMap,
  collectEntrypointFiles,
  detectDuplicateBlocks,
  isInScopeProductionFile,
  isLocaleDictionaryFile,
  normalizeOxlintFilename,
  resolveImportSpecifier,
  summarizeOxlintOutput,
  toPosixPath,
} from './code-health.mjs';

void describe('.stitch/code-health.mjs', () => {
  void it('normalizes paths and enforces production scope and exclusions cross-platform', () => {
    assert.equal(toPosixPath('packages\\plugin\\src\\index.ts'), 'packages/plugin/src/index.ts');
    assert.equal(isInScopeProductionFile('packages\\plugin\\src\\service.ts'), true);
    assert.equal(isInScopeProductionFile('packages/app-core/App.tsx'), true);
    assert.equal(isInScopeProductionFile('packages/tui-plugin/src/index.ts'), true);
    assert.equal(isInScopeProductionFile('apps/browser/src/popup.tsx'), true);
    assert.equal(isInScopeProductionFile('apps/server/web/src/main.tsx'), true);

    assert.equal(isLocaleDictionaryFile('packages/app-core/src/locales/zh-CN.ts'), true);
    assert.equal(isLocaleDictionaryFile('packages/plugin/src/client-locale.ts'), true);
    assert.equal(isLocaleDictionaryFile('packages/app-core/src/locales/i18n.ts'), false);
    assert.equal(isLocaleDictionaryFile('packages/app-core/src/lib/i18n.ts'), false);

    // Excluded extensions, test directories, dist/generated/vendor/.expo/web-build, and out-of-scope roots
    assert.equal(isInScopeProductionFile('.stitch/code-health.ts'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/src/types.d.ts'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/src/service.test.ts'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/src/service.test.tsx'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/tests/service.ts'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/src/tests/helper.ts'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/dist/index.ts'), false);
    assert.equal(isInScopeProductionFile('packages/app-core/src/generated/renderer.ts'), false);
    assert.equal(isInScopeProductionFile('packages/app-core/src/vendor/third-party.ts'), false);
    assert.equal(isInScopeProductionFile('packages/app-core/src/.expo/types.ts'), false);
    assert.equal(isInScopeProductionFile('apps/server/web/src/web-build/bundle.ts'), false);
    assert.equal(isInScopeProductionFile('apps/android/src/main.ts'), false);
    assert.equal(isInScopeProductionFile('apps/ios/src/main.tsx'), false);
    assert.equal(isInScopeProductionFile('fixtures/protocol/sample.ts'), false);
    assert.equal(isInScopeProductionFile('apps/harmony/src/index.ts'), false);
    assert.equal(isInScopeProductionFile('examples/mock-host/src/index.ts'), false);
    assert.equal(isInScopeProductionFile('patches/foo.ts'), false);
    assert.equal(isInScopeProductionFile('artifacts/code-health-baseline.ts'), false);
  });

  void it('computes SLOC, AST statements, cyclomatic complexity, nesting depth, and type escape hatches', () => {
    const source = [
      '// leading comment',
      '/* multi-line',
      '   comment with @ts-ignore */',
      '',
      '// @ts-expect-error deliberate test directive',
      'export function complexFn(a: any, b: unknown) {',
      '  const x = b as any;',
      '  const literal = "@ts-ignore inside string must not count";',
      '  if (a && b) {',
      '    for (let i = 0; i < 3; i++) {',
      '      if (i > 0) {',
      '        while (false) {',
      '          if (x) {',
      '            return literal;',
      '          }',
      '        }',
      '      } else if (i === 0) {',
      '        return a || b;',
      '      }',
      '    }',
      '  }',
      '  return x ?? null;',
      '}',
    ].join('\n');

    const result = analyzeSingleFile('packages/plugin/src/sample.ts', source);
    assert.equal(result.sloc, 18);
    assert.equal(result.escapeHatches.explicitAny, 1);
    assert.equal(result.escapeHatches.asAny, 1);
    assert.equal(result.escapeHatches.asUnknownCast, 0);
    assert.equal(result.escapeHatches.tsIgnore, 1);
    assert.equal(result.escapeHatches.tsExpectError, 1);
    assert.equal(result.escapeHatches.total, 4);

    assert.equal(result.functions.length, 1);
    const fn = result.functions[0];
    assert.equal(fn.name, 'complexFn');
    // 1 base + 4 if/else-if + 1 for + 1 while + 1 && + 1 || + 1 ?? = 10
    assert.equal(fn.cyclomatic, 10);
    // if(1) -> for(2) -> if(3) -> while(4) -> if(5); else-if stays at depth 3
    assert.equal(fn.maxNesting, 5);
    assert.ok(result.astStatements > 0);
  });

  void it('counts as unknown as T double casts as type escape hatches without double-counting safe or as-any casts', () => {
    const source = [
      'export function casts(v: string) {',
      '  const safe = v as unknown;',
      '  const safeChain = (v as unknown) as unknown;',
      '  const doubleCast = v as unknown as number;',
      '  const parenDoubleCast = (v as unknown) as { ok: boolean };',
      '  const toAny = v as unknown as any;',
      '  return [safe, safeChain, doubleCast, parenDoubleCast, toAny];',
      '}',
    ].join('\n');

    const result = analyzeSingleFile('packages/plugin/src/casts.ts', source);
    assert.equal(result.escapeHatches.explicitAny, 0);
    assert.equal(result.escapeHatches.asAny, 1);
    assert.equal(result.escapeHatches.asUnknownCast, 2);
    assert.equal(result.escapeHatches.total, 3);
  });

  void it('extracts AST leaf tokens accurately across template interpolations, regex literals, and TSX apostrophes', () => {
    const tsxSource = [
      'export function RenderCard(name: string) {',
      '  const greeting = `Hello ${name} // @ts-ignore fake directive inside template`;',
      '',
      '  // @ts-ignore real directive after template interpolation',
      '  const pattern = /foo\\/bar\'baz`qux/g;',
      '',
      '  const next = `second ${pattern.source} end`;',
      '  return (',
      '    <div>',
      "      <span>don't break lexical scanning</span>",
      '',
      '      <span>{greeting + next}</span>',
      '    </div>',
      '  );',
      '}',
    ].join('\n');

    const result = analyzeSingleFile('packages/app-core/src/card.tsx', tsxSource);
    // 15 total lines minus 3 blank lines minus 1 comment-only line = 11 SLOC
    assert.equal(result.sloc, 11);
    // Only the real comment @ts-ignore counts; the one inside the template literal must be ignored
    assert.equal(result.escapeHatches.tsIgnore, 1);
    assert.equal(result.escapeHatches.tsExpectError, 0);
    // Ensure tokens after template interpolation, regex, and TSX apostrophe were NOT collapsed
    assert.ok(result.tokens.length >= 45, `expected >= 45 AST tokens, got ${result.tokens.length}`);
    assert.ok(result.tokens.some((t) => t.key.includes('greeting')));
    assert.ok(result.tokens.some((t) => t.key.includes('pattern')));
    assert.ok(result.tokens.some((t) => t.key.includes("don't break lexical scanning")));
  });

  void it('detects normalized duplicate token blocks >= threshold while ignoring comments and whitespace', () => {
    const bodyLines = [];
    for (let i = 0; i < 12; i += 1) {
      bodyLines.push(`const v${i} = computeValue(input, ${i}) + offset;`);
    }
    const fileA = [
      'export function alpha(input: number, offset: number) {',
      '  // comment that should be ignored',
      ...bodyLines.map((l) => `  ${l}`),
      '  return v0;',
      '}',
    ].join('\n');
    const fileB = [
      'export function beta(input: number, offset: number) {',
      ...bodyLines.map((l) => `    ${l}   /* trailing comment */`),
      '  return v0;',
      '}',
    ].join('\n');

    const a = analyzeSingleFile('packages/plugin/src/a.ts', fileA);
    const b = analyzeSingleFile('packages/plugin/src/b.ts', fileB);
    const dup = detectDuplicateBlocks(
      [
        { file: a.file, tokens: a.tokens },
        { file: b.file, tokens: b.tokens },
      ],
      80,
    );

    assert.equal(dup.duplicateBlocksCount, 1);
    assert.ok(dup.duplicatedTokens >= 160);
    assert.ok(dup.duplicatedTokenRatioPct > 0);
    assert.equal(dup.blocks[0].occurrences, 2);
  });

  void it('detects 3+ duplicate blocks across all pairs and suppresses subsumed shorter sub-blocks', () => {
    const sharedTail = [];
    for (let i = 0; i < 10; i += 1) {
      sharedTail.push(`const s${i} = step(${i}, value);`);
    }
    const extraPrefix = [
      'const p1 = initPrefix(value, 1);',
      'const p2 = initPrefix(value, 2);',
      'const p3 = initPrefix(value, 3);',
    ];

    // File A has only sharedTail (different prefix); Files B and C share extraPrefix + sharedTail.
    // With bucket[0]-only anchoring, (B, C)'s longer match on extraPrefix+sharedTail or B-vs-C
    // when A has a different boundary would be missed; pairwise comparison must catch both.
    const fileA = [
      'export function fnA(value: number) {',
      '  const uniqueA = 100;',
      ...sharedTail.map((l) => `  ${l}`),
      '  return s0 + uniqueA;',
      '}',
    ].join('\n');
    const fileB = [
      'export function fnB(value: number) {',
      ...extraPrefix.map((l) => `  ${l}`),
      ...sharedTail.map((l) => `  ${l}`),
      '  return s0 + p1;',
      '}',
    ].join('\n');
    const fileC = [
      'export function fnC(value: number) {',
      ...extraPrefix.map((l) => `  ${l}`),
      ...sharedTail.map((l) => `  ${l}`),
      '  return s0 + p1;',
      '}',
    ].join('\n');

    const a = analyzeSingleFile('packages/plugin/src/dup-a.ts', fileA);
    const b = analyzeSingleFile('packages/plugin/src/dup-b.ts', fileB);
    const c = analyzeSingleFile('packages/plugin/src/dup-c.ts', fileC);

    const dup = detectDuplicateBlocks(
      [
        { file: a.file, tokens: a.tokens },
        { file: b.file, tokens: b.tokens },
        { file: c.file, tokens: c.tokens },
      ],
      60,
    );

    // Must find the longer B+C block (occurrences=2) AND the 3-way A+B+C sharedTail block (occurrences=3)
    const threeWay = dup.blocks.find((blk) => blk.occurrences === 3);
    const twoWayLonger = dup.blocks.find((blk) => blk.occurrences === 2 && blk.tokens > (threeWay?.tokens ?? 0));
    assert.ok(threeWay, 'expected 3-way duplicate block across A, B, and C');
    assert.ok(twoWayLonger, 'expected longer 2-way duplicate block between B and C');

    // Now test pure subsumption: two identical files with a repeated internal pattern
    // should not double-count a shorter sub-block fully contained inside the full match.
    const subDup = detectDuplicateBlocks(
      [
        { file: b.file, tokens: b.tokens },
        { file: c.file, tokens: c.tokens },
      ],
      60,
    );
    assert.equal(subDup.duplicateBlocksCount, 1);
  });

  void it('identifies unused internal exports, test-only exports, and enforces re-export & trailing-slash semantics', () => {
    const fileContents = new Map([
      [
        'packages/plugin/src/index.ts',
        [
          'import { usedFromBarrel } from "./barrel/";',
          'export { usedHelper } from "./internal.js";',
          'export const publicApi = usedFromBarrel;',
        ].join('\n'),
      ],
      [
        'packages/plugin/src/barrel/index.ts',
        [
          'export * from "./star-source.js";',
          'export * as UnusedNS from "./ns-source.js";',
          'export const usedFromBarrel = 42;',
        ].join('\n'),
      ],
      [
        'packages/plugin/src/barrel/star-source.ts',
        [
          'export const starNamed = 1;',
          'export default function defaultNotReexportedByStar() { return 0; }',
        ].join('\n'),
      ],
      [
        'packages/plugin/src/barrel/ns-source.ts',
        [
          'export const usedFromBarrel = 999;',
          'export function nsHelper() { return 1; }',
        ].join('\n'),
      ],
      [
        'packages/plugin/src/internal.ts',
        [
          'export function usedHelper() { return 1; }',
          'export function testOnlyHelper() { return 2; }',
          'export function unusedInternalHelper() { return 3; }',
        ].join('\n'),
      ],
      [
        'packages/plugin/src/orphan.ts',
        'export const neverImported = true;\n',
      ],
      [
        'packages/protocol/src/index.ts',
        'export * from "./legacy.js";\n',
      ],
      [
        'packages/protocol/src/legacy.ts',
        [
          'export interface LegacyWireEnvelope { version: number; }',
          'export const legacyEnvelopeSchema = {};',
        ].join('\n'),
      ],
      [
        'packages/plugin/tests/internal.test.ts',
        'import { testOnlyHelper } from "../src/internal.js";\nvoid testOnlyHelper;\n',
      ],
    ]);

    const inScopeFiles = [...fileContents.keys()].filter((f) => !f.includes('/tests/'));
    const testFiles = ['packages/plugin/tests/internal.test.ts'];

    // Verify trailing-slash relative import resolution (`./barrel/` -> `.../barrel/index.ts`)
    const knownSet = new Set(inScopeFiles);
    assert.equal(
      resolveImportSpecifier('packages/plugin/src/index.ts', './barrel/', new Map(), knownSet),
      'packages/plugin/src/barrel/index.ts',
    );
    assert.equal(
      resolveImportSpecifier('packages/plugin/src/barrel/star-source.ts', './', new Map(), knownSet),
      'packages/plugin/src/barrel/index.ts',
    );

    const graph = analyzeWorkspaceGraph({
      inScopeFiles,
      externalFiles: [],
      testFiles,
      fileContents,
      workspacePackages: new Map(),
      entrypointFiles: new Set([
        'packages/plugin/src/index.ts',
        'packages/protocol/src/index.ts',
      ]),
    });

    assert.deepEqual(graph.unusedSourceFiles, ['packages/plugin/src/orphan.ts']);
    assert.deepEqual(
      graph.testOnlyExports.map((e) => `${e.file}:${e.symbol}`),
      ['packages/plugin/src/internal.ts:testOnlyHelper'],
    );
    // `UnusedNS` is unused -> ns-source exports must NOT be falsely marked used by `usedFromBarrel`.
    // `default` in star-source is NOT re-exported by `export *` -> must remain unused.
    const unusedList = graph.unusedInternalExports.map((e) => `${e.file}:${e.symbol}`);
    assert.ok(unusedList.includes('packages/plugin/src/barrel/index.ts:UnusedNS'));
    assert.ok(unusedList.includes('packages/plugin/src/barrel/ns-source.ts:usedFromBarrel'));
    assert.ok(unusedList.includes('packages/plugin/src/barrel/ns-source.ts:nsHelper'));
    assert.ok(unusedList.includes('packages/plugin/src/barrel/star-source.ts:default'));
    assert.ok(unusedList.includes('packages/plugin/src/internal.ts:unusedInternalHelper'));
    assert.ok(unusedList.includes('packages/plugin/src/orphan.ts:neverImported'));
    assert.ok(!unusedList.includes('packages/plugin/src/internal.ts:testOnlyHelper'));
  });

  void it('preserves all workspace packages deterministically when multiple packages share the same name', () => {
    const tempRoot = mkdtempSync(join(tmpdir(), 'code-health-ws-'));
    try {
      mkdirSync(join(tempRoot, 'packages/tui'), { recursive: true });
      mkdirSync(join(tempRoot, 'packages/tui-plugin/src'), { recursive: true });

      writeFileSync(
        join(tempRoot, 'packages/tui/package.json'),
        JSON.stringify({ name: 'ds-harness-remote-tui', main: './index.js' }),
      );
      writeFileSync(
        join(tempRoot, 'packages/tui-plugin/package.json'),
        JSON.stringify({ name: 'ds-harness-remote-tui', main: './dist/index.js' }),
      );
      writeFileSync(
        join(tempRoot, 'dsh-plugin.json'),
        JSON.stringify({ facets: { host: { entry: 'index.js' } } }),
      );

      const pkgMap = buildWorkspacePackageMap(tempRoot);
      const tuiEntries = pkgMap.get('ds-harness-remote-tui');
      assert.ok(Array.isArray(tuiEntries));
      assert.deepEqual(
        tuiEntries.map((e) => e.dir),
        ['packages/tui', 'packages/tui-plugin'],
      );

      const knownFiles = new Set([
        'index.js',
        'packages/tui/index.js',
        'packages/tui-plugin/src/index.ts',
      ]);
      const entrypoints = collectEntrypointFiles(tempRoot, pkgMap, knownFiles);
      assert.ok(entrypoints.has('index.js'));
      assert.ok(entrypoints.has('packages/tui/index.js'));
      assert.ok(entrypoints.has('packages/tui-plugin/src/index.ts'));
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  void it('normalizes oxlint filenames across Windows drive casing and path prefix boundaries', () => {
    assert.equal(
      normalizeOxlintFilename('C:\\Work\\repo\\packages\\plugin\\src\\index.ts', 'c:/Work/repo'),
      'packages/plugin/src/index.ts',
    );
    assert.equal(
      normalizeOxlintFilename('/tmp/repo/packages/plugin/src/index.ts', '/tmp/repo/'),
      'packages/plugin/src/index.ts',
    );
    // Sibling directory sharing a prefix must NOT be stripped
    assert.equal(
      normalizeOxlintFilename('/tmp/repo-other/packages/plugin/src/index.ts', '/tmp/repo'),
      '/tmp/repo-other/packages/plugin/src/index.ts',
    );
    assert.equal(
      normalizeOxlintFilename('./packages/plugin/src/index.ts', '/tmp/repo'),
      'packages/plugin/src/index.ts',
    );
  });

  void it('does not misclassify JSX child text containing comment-like sequences as TS escape directives', () => {
    const tsxCases = [
      'export const a = <div>// @ts-ignore</div>;',
      'export const b = <div>/* @ts-expect-error */</div>;',
      'export const c = <div>{1} // @ts-ignore</div>;',
    ];

    for (const source of tsxCases) {
      const result = analyzeSingleFile('packages/app-core/src/jsx-text-case.tsx', source);
      assert.equal(result.escapeHatches.tsIgnore, 0, `expected tsIgnore=0 for: ${source}`);
      assert.equal(result.escapeHatches.tsExpectError, 0, `expected tsExpectError=0 for: ${source}`);
      assert.equal(result.escapeHatches.total, 0, `expected total=0 for: ${source}`);
    }

    // Real comments inside JSX expressions and outside JSX text must still be counted
    const realCommentTsx = [
      '// @ts-ignore real leading comment',
      'export const d = (',
      '  <div>',
      '    // @ts-ignore fake text inside JSX',
      '    {/* @ts-expect-error real JSX expression comment */}',
      '    <span>{1} // @ts-ignore fake trailing text</span>',
      '  </div>',
      ');',
    ].join('\n');
    const realResult = analyzeSingleFile('packages/app-core/src/jsx-real-comments.tsx', realCommentTsx);
    assert.equal(realResult.escapeHatches.tsIgnore, 1);
    assert.equal(realResult.escapeHatches.tsExpectError, 1);
    assert.equal(realResult.escapeHatches.total, 2);
  });

  void it('separates oxlint warnings from errors and fails closed on fatal or unexplained non-zero exits', () => {
    const repoRoot = '/tmp/repo';
    const inScopeSet = new Set([
      'packages/plugin/src/a.ts',
      'packages/plugin/src/b.ts',
    ]);

    const mixedJson = JSON.stringify({
      diagnostics: [
        {
          filename: '/tmp/repo/packages/plugin/src/b.ts',
          severity: 'warning',
          code: 'eslint(no-unused-vars)',
          message: 'unused x',
          labels: [{ span: { line: 10 } }],
        },
        {
          filename: '/tmp/repo/packages/plugin/src/a.ts',
          severity: 'error',
          code: 'typescript(no-floating-promises)',
          message: 'floating promise',
          labels: [{ span: { line: 4 } }],
        },
        {
          filename: '/tmp/repo/packages/plugin/src/a.ts',
          severity: 'warning',
          code: 'react-hooks(exhaustive-deps)',
          message: 'missing dep',
          labels: [{ span: { line: 2 } }],
        },
        // Out-of-scope warning should be ignored
        {
          filename: '/tmp/repo/packages/plugin/tests/a.test.ts',
          severity: 'warning',
          code: 'eslint(no-unused-vars)',
          message: 'unused test var',
          labels: [{ span: { line: 1 } }],
        },
      ],
    });

    const summary = summarizeOxlintOutput(mixedJson, {
      repoRoot,
      inScopeSet,
      exitCode: 1,
    });
    assert.equal(summary.totalWarnings, 2);
    assert.equal(summary.totalErrors, 1);
    assert.deepEqual(
      summary.warningsByFile.map((f) => `${f.file}:${f.warnings}`),
      ['packages/plugin/src/a.ts:1', 'packages/plugin/src/b.ts:1'],
    );
    assert.deepEqual(
      summary.errorsByFile.map((f) => `${f.file}:${f.errors}`),
      ['packages/plugin/src/a.ts:1'],
    );

    // Non-zero exit with empty filename fatal diagnostic must throw
    const fatalEmptyFilenameJson = JSON.stringify({
      diagnostics: [
        {
          filename: '',
          severity: 'error',
          code: 'tsgolint',
          message: 'Failed to load tsconfig.json',
        },
      ],
    });
    assert.throws(
      () => summarizeOxlintOutput(fatalEmptyFilenameJson, { repoRoot, inScopeSet, exitCode: 1 }),
      /fatal\/fileless diagnostic/i,
    );

    // Non-zero exit with out-of-scope error diagnostic must throw
    const outOfScopeErrorJson = JSON.stringify({
      diagnostics: [
        {
          filename: '/tmp/repo/tsconfig.json',
          severity: 'error',
          code: 'config',
          message: 'Invalid compilerOptions',
        },
      ],
    });
    assert.throws(
      () => summarizeOxlintOutput(outOfScopeErrorJson, { repoRoot, inScopeSet, exitCode: 1 }),
      /out-of-scope error diagnostic/i,
    );

    // Non-zero exit with no in-scope error diagnostics (e.g., empty diagnostics) must throw
    assert.throws(
      () => summarizeOxlintOutput(JSON.stringify({ diagnostics: [] }), {
        repoRoot,
        inScopeSet,
        exitCode: 2,
        stderr: 'tsgolint crashed',
      }),
      /without any in-scope error diagnostics/i,
    );
  });
});
