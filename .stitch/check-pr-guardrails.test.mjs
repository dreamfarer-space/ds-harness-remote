import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
  collectChangedFiles,
  evaluatePrGuardrails,
  parseUpstreamHotZoneFiles,
} from './check-pr-guardrails.mjs';

const SAMPLE_IN_FLIGHT = `# Upstream In-Flight Work

## Hot-Zone Source Files (2)

- \`packages/plugin/src/harness-remote-bridge.ts\` (#779, #770)
- \`packages/protocol/src/index.ts\` (#788, #779, #747)

## Recent Open Upstream Issues (Top 1)
- #837: example
`;

test('parseUpstreamHotZoneFiles extracts hot-zone file paths and PR references', () => {
  const hot = parseUpstreamHotZoneFiles(SAMPLE_IN_FLIGHT);
  assert.equal(hot.size, 2);
  assert.equal(hot.get('packages/plugin/src/harness-remote-bridge.ts'), '#779, #770');
  assert.equal(hot.get('packages/protocol/src/index.ts'), '#788, #779, #747');
});

test('stitch/* branch fails when modifying fork-only infrastructure files', () => {
  const { errors } = evaluatePrGuardrails({
    allChangedFiles: ['.stitch/GUARDRAILS.md', 'packages/plugin/src/foo.ts', 'packages/plugin/dist/index.js'],
    headRef: 'stitch/some-fix-123',
  });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /fork-only infrastructure/);

  const wfResult = evaluatePrGuardrails({
    allChangedFiles: ['.github/workflows/stitch-pr-guardrails.yml'],
    headRef: 'stitch/touch-workflow',
  });
  assert.equal(wfResult.errors.length, 1);
});

test('non-stitch maintenance branch may update .stitch/ and fork workflows', () => {
  const { errors, warnings } = evaluatePrGuardrails({
    allChangedFiles: [
      '.stitch/GUARDRAILS.md',
      '.stitch/check-pr-guardrails.mjs',
      '.github/workflows/stitch-pr-guardrails.yml',
    ],
    headRef: 'chore/stitch-guardrails',
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test('forbidden tracked files fail when added/modified but not when deleted', () => {
  const added = evaluatePrGuardrails({
    allChangedFiles: [
      'apps/server/data/state.json',
      'apps/server/.env',
      'packages/plugin/dist/client.js',
      'packages/app-core/src/generated/renderer.ts',
    ],
    addedOrModifiedFiles: [
      'apps/server/data/state.json',
      'apps/server/.env',
      'packages/plugin/dist/client.js',
      'packages/app-core/src/generated/renderer.ts',
    ],
    headRef: 'fix/leak',
  });
  assert.equal(added.errors.length, 4);

  const allowedExample = evaluatePrGuardrails({
    allChangedFiles: ['apps/server/.env.example'],
    addedOrModifiedFiles: ['apps/server/.env.example'],
    headRef: 'docs/env-example',
  });
  assert.deepEqual(allowedExample.errors, []);

  const deleted = evaluatePrGuardrails({
    allChangedFiles: ['apps/server/data/state.json'],
    addedOrModifiedFiles: [],
    headRef: 'chore/cleanup-data',
  });
  assert.deepEqual(deleted.errors, []);
});

test('docs/TODO.md modification requires keeping @noble/hashes/crypto.js entry', () => {
  const missing = evaluatePrGuardrails({
    allChangedFiles: ['docs/TODO.md'],
    todoContent: '# TODO\n- something else\n',
  });
  assert.equal(missing.errors.length, 1);
  assert.match(missing.errors[0], /@noble\/hashes\/crypto\.js/);

  const kept = evaluatePrGuardrails({
    allChangedFiles: ['docs/TODO.md'],
    todoContent: '# TODO\n- Keep Metro `@noble/hashes/crypto.js` fallback until fixed\n',
  });
  assert.deepEqual(kept.errors, []);
});

test('advisory warnings fire for missing plugin dist rebuilds and upstream hot-zone overlap', () => {
  const res = evaluatePrGuardrails({
    allChangedFiles: [
      'packages/plugin/src/harness-remote-bridge.ts',
      'packages/plugin/src/client/shell.ts',
    ],
    headRef: 'stitch/fix-bridge',
    upstreamInFlightMarkdown: SAMPLE_IN_FLIGHT,
  });
  assert.deepEqual(res.errors, []);
  assert.equal(res.warnings.length, 3);
  assert.match(res.warnings[0], /packages\/plugin\/dist\/index\.js/);
  assert.match(res.warnings[1], /packages\/plugin\/dist\/client\.github\.js/);
  assert.match(res.warnings[2], /#779, #770/);

  const localeOnly = evaluatePrGuardrails({
    allChangedFiles: ['packages/plugin/src/client-locale.ts'],
    headRef: 'stitch/update-locale',
  });
  assert.deepEqual(localeOnly.errors, []);
  assert.equal(localeOnly.warnings.length, 1);
  assert.match(localeOnly.warnings[0], /packages\/plugin\/dist\/client\.github\.js/);

  const rebuilt = evaluatePrGuardrails({
    allChangedFiles: [
      'packages/plugin/src/types.ts',
      'packages/plugin/src/client/types.ts',
    ],
    headRef: 'stitch/types-only',
  });
  assert.deepEqual(rebuilt.errors, []);
  assert.deepEqual(rebuilt.warnings, []);
});

test('collectChangedFiles uses merge-base so main moving ahead causes zero false positives', () => {
  const repoDir = mkdtempSync(join(tmpdir(), 'dsh-guardrails-test-'));
  try {
    const git = (args) =>
      execFileSync('git', args, { cwd: repoDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const write = (rel, content) => {
      const full = join(repoDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, 'utf8');
    };

    git(['init', '-b', 'main']);
    git(['config', 'user.email', 'test@example.com']);
    git(['config', 'user.name', 'Test']);
    git(['config', 'core.autocrlf', 'false']);

    write('README.md', 'base\n');
    git(['add', '.']);
    git(['commit', '-m', 'base']);

    // Create a PR branch modifying only a plugin file.
    git(['checkout', '-b', 'stitch/pr-branch']);
    write('packages/plugin/src/a.ts', 'export const a = 1;\n');
    git(['add', '.']);
    git(['commit', '-m', 'pr change']);
    const headSha = git(['rev-parse', 'HEAD']);

    // Advance main with a fork-only file change after branch point.
    git(['checkout', 'main']);
    write('.stitch/UPSTREAM_IN_FLIGHT.md', 'updated\n');
    git(['add', '.']);
    git(['commit', '-m', 'main advances']);
    const baseSha = git(['rev-parse', 'HEAD']);

    const { allChangedFiles, addedOrModifiedFiles } = collectChangedFiles(repoDir, baseSha, headSha);
    assert.deepEqual(allChangedFiles, ['packages/plugin/src/a.ts']);
    assert.deepEqual(addedOrModifiedFiles, ['packages/plugin/src/a.ts']);
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
  }
});
