import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeSingleFile,
  analyzeWorkspaceGraph,
  detectDuplicateBlocks,
  isInScopeProductionFile,
  toPosixPath,
} from './code-health.mjs';

void describe('scripts/code-health.mjs', () => {
  void it('normalizes paths and enforces production scope and exclusions cross-platform', () => {
    assert.equal(toPosixPath('packages\\plugin\\src\\index.ts'), 'packages/plugin/src/index.ts');
    assert.equal(isInScopeProductionFile('packages\\plugin\\src\\service.ts'), true);
    assert.equal(isInScopeProductionFile('apps/browser/src/popup.tsx'), true);
    assert.equal(isInScopeProductionFile('apps/android/src/main.ts'), true);
    assert.equal(isInScopeProductionFile('apps/ios/src/main.tsx'), true);

    // Excluded extensions, test directories, dist/generated, and out-of-scope roots
    assert.equal(isInScopeProductionFile('packages/plugin/src/types.d.ts'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/src/service.test.ts'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/src/service.test.tsx'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/tests/service.ts'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/src/tests/helper.ts'), false);
    assert.equal(isInScopeProductionFile('packages/plugin/dist/index.ts'), false);
    assert.equal(isInScopeProductionFile('packages/app-core/src/generated/renderer.ts'), false);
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

  void it('identifies unused internal exports and orphaned files while protecting contract boundaries', () => {
    const fileContents = new Map([
      [
        'packages/plugin/src/index.ts',
        [
          'export { usedHelper } from "./internal.js";',
          'export const publicApi = 1;',
        ].join('\n'),
      ],
      [
        'packages/plugin/src/internal.ts',
        [
          'export function usedHelper() { return 1; }',
          'export function unusedInternalHelper() { return 2; }',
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
    ]);

    const graph = analyzeWorkspaceGraph({
      inScopeFiles: [...fileContents.keys()],
      externalFiles: [],
      fileContents,
      workspacePackages: new Map(),
      entrypointFiles: new Set([
        'packages/plugin/src/index.ts',
        'packages/protocol/src/index.ts',
      ]),
    });

    assert.deepEqual(graph.unusedSourceFiles, ['packages/plugin/src/orphan.ts']);
    assert.deepEqual(
      graph.unusedInternalExports.map((e) => `${e.file}:${e.symbol}`),
      [
        'packages/plugin/src/internal.ts:unusedInternalHelper',
        'packages/plugin/src/orphan.ts:neverImported',
      ],
    );
  });
});
