#!/usr/bin/env node
/**
 * Fork-only PR guardrail checker for `dreamfarer-space/ds-harness-remote`.
 *
 * Runs fast, zero-install hygiene checks on fork pull requests:
 * - Hard errors:
 *   1. `stitch/*` branches modifying fork-only infrastructure files
 *   2. Forbidden tracked files added or modified (secrets, runtime data, ignored dist/artifacts)
 *   3. Premature removal of the Metro `@noble/hashes/crypto.js` TODO from `docs/TODO.md`
 *   4. Repository manifest & tracked-file contract violations (`scripts/check-repository-contracts.mjs --manifests-only`)
 * - Advisory warnings (never fail type/comment-only or orthogonal PRs):
 *   1. Plugin/shared runtime source changed without updating committed `packages/plugin/dist/{index,client.github}.js`
 *   2. Touched source files overlapping upstream Hot-Zone Source Files in `.stitch/UPSTREAM_IN_FLIGHT.md`
 *
 * Never submit `.stitch/` or `.github/workflows/stitch-pr-guardrails.yml` upstream.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FORK_ONLY_EXACT_FILES = new Set([
  '.github/ISSUE_TEMPLATE/00-bot-task.yml',
  '.github/workflows/sync-upstream-main.yml',
  '.github/workflows/sync-upstream-in-flight.yml',
  '.github/workflows/stitch-pr-guardrails.yml',
]);

const FORBIDDEN_ADDED_PATTERNS = [
  { pattern: /^apps\/server\/data\//, reason: 'self-hosted server runtime data must never be committed' },
  { pattern: /^packages\/plugin\/dist\/client\.js$/, reason: '`packages/plugin/dist/client.js` is git-ignored; only commit `dist/index.js` and `dist/client.github.js`' },
  { pattern: /^packages\/app-core\/src\/generated\//, reason: '`packages/app-core/src/generated/` contains ephemeral renderer outputs and must never be committed' },
  { pattern: /^artifacts\//, reason: 'temporary verification artifacts must not be committed' },
  { pattern: /^docs\/screenshots\//, reason: 'debug/verification screenshots must not be committed' },
  { pattern: /^(?:apps\/server-web|apps\/web|k8s|terraform)\//, reason: 'forbidden repository scope directory per AGENTS.md' },
];

const ENV_FILE_PATTERN = /(?:^|\/)\.env(?:\.[^/]+)?$/i;
const ALLOWED_ENV_TEMPLATE_PATTERN = /(?:^|\/)\.env\.(?:example|sample|template)$/i;

const HOST_BUNDLE_SOURCE_PATTERNS = [
  /^packages\/(?:protocol|crypto|webrtc|client-core)\/src\/.+\.(?:[cm]?[jt]sx?)$/,
  /^packages\/plugin\/src\/.+\.(?:[cm]?[jt]sx?)$/,
];

const CLIENT_BUNDLE_SOURCE_PATTERNS = [
  /^packages\/plugin\/src\/client\.ts$/,
  /^packages\/plugin\/src\/client-locale\.ts$/,
  /^packages\/plugin\/src\/client\/.+\.(?:[cm]?[jt]sx?)$/,
];

const TYPE_ONLY_FILE_PATTERN = /(?:\.d\.ts|(?:^|\/)types\.ts)$/;

export function normalizePath(filePath) {
  return String(filePath ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
}

export function isForkOnlyPath(filePath) {
  const normalized = normalizePath(filePath);
  return normalized.startsWith('.stitch/') || FORK_ONLY_EXACT_FILES.has(normalized);
}

export function isForbiddenAddedPath(filePath) {
  const normalized = normalizePath(filePath);
  if (ENV_FILE_PATTERN.test(normalized) && !ALLOWED_ENV_TEMPLATE_PATTERN.test(normalized)) {
    return 'environment secret files (`.env*`) must never be committed';
  }
  for (const { pattern, reason } of FORBIDDEN_ADDED_PATTERNS) {
    if (pattern.test(normalized)) {
      return reason;
    }
  }
  return null;
}

export function parseUpstreamHotZoneFiles(markdown) {
  const hotFiles = new Map();
  if (typeof markdown !== 'string' || markdown.length === 0) {
    return hotFiles;
  }
  let inSection = false;
  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (/^##\s+Hot-Zone Source Files\b/.test(line)) {
      inSection = true;
      continue;
    }
    if (inSection && /^##\s+/.test(line)) {
      break;
    }
    if (!inSection) continue;
    const match = line.match(/^-\s+`([^`]+)`\s+\(([^)]+)\)$/);
    if (match) {
      hotFiles.set(normalizePath(match[1]), match[2]);
    }
  }
  return hotFiles;
}

function isHostBundleRuntimeSource(filePath) {
  if (TYPE_ONLY_FILE_PATTERN.test(filePath)) return false;
  if (CLIENT_BUNDLE_SOURCE_PATTERNS.some((re) => re.test(filePath))) return false;
  return HOST_BUNDLE_SOURCE_PATTERNS.some((re) => re.test(filePath));
}

function isClientBundleRuntimeSource(filePath) {
  if (TYPE_ONLY_FILE_PATTERN.test(filePath)) return false;
  return CLIENT_BUNDLE_SOURCE_PATTERNS.some((re) => re.test(filePath));
}

export function evaluatePrGuardrails({
  allChangedFiles = [],
  addedOrModifiedFiles = allChangedFiles,
  headRef = '',
  todoContent = null,
  upstreamInFlightMarkdown = '',
}) {
  const errors = [];
  const warnings = [];

  const allNormalized = [...new Set(allChangedFiles.map(normalizePath).filter(Boolean))].sort();
  const presentNormalized = [...new Set(addedOrModifiedFiles.map(normalizePath).filter(Boolean))].sort();
  const allSet = new Set(allNormalized);

  // 1. Protect fork-only infrastructure from automated `stitch/*` PRs.
  if (/^stitch\//i.test(headRef)) {
    const touchedForkFiles = allNormalized.filter(isForkOnlyPath);
    if (touchedForkFiles.length > 0) {
      errors.push(
        `Automated branch \`${headRef}\` must not modify fork-only infrastructure files: ${touchedForkFiles.join(', ')}`,
      );
    }
  }

  // 2. Reject forbidden tracked files when added or modified.
  for (const file of presentNormalized) {
    const reason = isForbiddenAddedPath(file);
    if (reason) {
      errors.push(`Forbidden tracked file \`${file}\`: ${reason}`);
    }
  }

  // 3. Enforce AGENTS.md docs/TODO.md retention rule for Metro fallback.
  if (allSet.has('docs/TODO.md')) {
    if (typeof todoContent !== 'string' || !todoContent.includes('@noble/hashes/crypto.js')) {
      errors.push(
        'Modified `docs/TODO.md` must retain the Metro `@noble/hashes/crypto.js` fallback item until fixed (per AGENTS.md).',
      );
    }
  }

  // 4. Advisory: remind to rebuild committed plugin bundles when runtime sources change.
  const touchedHostSources = allNormalized.filter(isHostBundleRuntimeSource);
  if (touchedHostSources.length > 0 && !allSet.has('packages/plugin/dist/index.js')) {
    warnings.push(
      `Plugin/shared runtime sources changed (${touchedHostSources.slice(0, 5).join(', ')}${touchedHostSources.length > 5 ? ', ...' : ''}) without updating \`packages/plugin/dist/index.js\`. Run \`pnpm --filter ./packages/plugin build\` unless this PR is strictly type-only or comment-only.`,
    );
  }

  const touchedClientSources = allNormalized.filter(isClientBundleRuntimeSource);
  if (touchedClientSources.length > 0 && !allSet.has('packages/plugin/dist/client.github.js')) {
    warnings.push(
      `Plugin web client sources changed (${touchedClientSources.slice(0, 5).join(', ')}${touchedClientSources.length > 5 ? ', ...' : ''}) without updating \`packages/plugin/dist/client.github.js\`. Run \`pnpm --filter ./packages/plugin build\` unless this PR is strictly type-only or comment-only.`,
    );
  }

  // 5. Advisory: warn when a PR touches files currently claimed by open upstream PRs.
  const hotFiles = parseUpstreamHotZoneFiles(upstreamInFlightMarkdown);
  for (const file of allNormalized) {
    const prRefs = hotFiles.get(file);
    if (prRefs) {
      warnings.push(
        `Touched file \`${file}\` is in upstream Hot-Zone Source Files (${prRefs}); confirm no overlap with active upstream PRs.`,
      );
    }
  }

  return { errors, warnings };
}

function runGit(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

export function collectChangedFiles(cwd, baseSha, headSha) {
  const mergeBase = runGit(cwd, ['merge-base', baseSha, headSha]);
  const allOutput = runGit(cwd, ['diff', '--name-only', `${mergeBase}..${headSha}`]);
  const presentOutput = runGit(cwd, [
    'diff',
    '--name-only',
    '--diff-filter=ACMRT',
    `${mergeBase}..${headSha}`,
  ]);
  const splitLines = (text) => (text ? text.split(/\r?\n/).filter(Boolean) : []);
  return {
    mergeBase,
    allChangedFiles: splitLines(allOutput),
    addedOrModifiedFiles: splitLines(presentOutput),
  };
}

function formatAnnotation(level, message) {
  return process.env.GITHUB_ACTIONS === 'true' ? `::${level}::${message}` : `[${level.toUpperCase()}] ${message}`;
}

export function runCli({
  cwd = process.cwd(),
  baseSha = process.env.BASE_SHA || 'origin/main',
  headSha = process.env.HEAD_SHA || 'HEAD',
  headRef = process.env.HEAD_REF || '',
  runContracts = process.env.SKIP_CONTRACTS !== '1',
} = {}) {
  const { mergeBase, allChangedFiles, addedOrModifiedFiles } = collectChangedFiles(cwd, baseSha, headSha);

  const todoPath = resolve(cwd, 'docs/TODO.md');
  const todoContent = existsSync(todoPath) ? readFileSync(todoPath, 'utf8') : null;

  const inFlightPath = resolve(cwd, '.stitch/UPSTREAM_IN_FLIGHT.md');
  const upstreamInFlightMarkdown = existsSync(inFlightPath) ? readFileSync(inFlightPath, 'utf8') : '';

  const { errors, warnings } = evaluatePrGuardrails({
    allChangedFiles,
    addedOrModifiedFiles,
    headRef,
    todoContent,
    upstreamInFlightMarkdown,
  });

  if (runContracts) {
    const contractsScript = resolve(cwd, 'scripts/check-repository-contracts.mjs');
    if (existsSync(contractsScript)) {
      try {
        execFileSync(process.execPath, [contractsScript, '--manifests-only'], {
          cwd,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } catch (error) {
        const stderr = error && typeof error === 'object' && 'stderr' in error ? String(error.stderr ?? '').trim() : '';
        const stdout = error && typeof error === 'object' && 'stdout' in error ? String(error.stdout ?? '').trim() : '';
        const detail = [stdout, stderr].filter(Boolean).join('\n') || (error instanceof Error ? error.message : String(error));
        errors.push(`scripts/check-repository-contracts.mjs --manifests-only failed:\n${detail}`);
      }
    }
  }

  console.log(
    `Stitch PR guardrails checked ${allChangedFiles.length} changed file(s) (merge-base ${mergeBase.slice(0, 8)}..${headSha.slice(0, 8)}, headRef=${headRef || '<unset>'}).`,
  );

  for (const warning of warnings) {
    console.warn(formatAnnotation('warning', warning));
  }
  for (const error of errors) {
    console.error(formatAnnotation('error', error));
  }

  return { errors, warnings, allChangedFiles };
}

const isDirectExecution =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  const result = runCli();
  if (result.errors.length > 0) {
    process.exitCode = 1;
  }
}
