#!/usr/bin/env node
/**
 * Fork-only static code health analyzer for Stitch Loop 1 (`dreamfarer-space/ds-harness-remote`).
 *
 * Writes baseline reports to git-ignored `artifacts/code-health-baseline.json`.
 * Never submit `.stitch/` to upstream `liguobao/ds-harness-remote`.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));

export const IN_SCOPE_ROOTS = [
  'packages/plugin/src',
  'packages/protocol/src',
  'packages/crypto/src',
  'packages/webrtc/src',
  'packages/client-core/src',
  'packages/app-core/src',
  'packages/tui-plugin/src',
  'apps/server/src',
  'apps/server/web/src',
  'apps/browser/src',
];

export const IN_SCOPE_FILES = [
  'packages/app-core/App.tsx',
];

const IN_SCOPE_FILE_SET = new Set(IN_SCOPE_FILES);

const EXCLUDED_TOP_LEVEL_PREFIXES = [
  '.stitch/',
  'fixtures/',
  'examples/mock-host/',
  'apps/harmony/',
  'patches/',
  'artifacts/',
];

const EXCLUDED_DIR_NAMES = new Set([
  'tests',
  'dist',
  'generated',
  'vendor',
  '.expo',
  'web-build',
  'node_modules',
  '.git',
]);

const EXTERNAL_CONSUMER_ROOTS = [
  'packages/tui',
  'packages/app-core/scripts',
  'packages/plugin/bin',
  'packages/plugin/scripts',
  'apps/android',
  'apps/ios',
  'scripts',
];

const EXTERNAL_CONSUMER_FILES = [
  'index.js',
  'packages/plugin/public.d.ts',
  'apps/browser/esbuild.mjs',
  'packages/tui-plugin/scripts/build.mjs',
];

const DUPLICATE_MIN_TOKENS = 80;
const HIGH_CYCLOMATIC_THRESHOLD = 15;
const HIGH_NESTING_THRESHOLD = 4;
const OVERSIZED_FN_STATEMENTS_THRESHOLD = 80;
const GOD_FILE_SLOC_THRESHOLD = 1000;
const TOP_HOTSPOTS_LIMIT = 10;

let cachedTs = null;
function loadTypeScript() {
  if (!cachedTs) {
    cachedTs = createRequire(import.meta.url)('typescript');
  }
  return cachedTs;
}

export function compareStrings(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function toPosixPath(filePath) {
  return String(filePath).replace(/\\/g, '/').replace(/^\.\//, '');
}

export function isLocaleDictionaryFile(relPath) {
  const norm = toPosixPath(relPath);
  return norm === 'packages/plugin/src/client-locale.ts'
    || /^packages\/app-core\/src\/locales\/[a-z]{2,3}(?:-[A-Za-z0-9]+)+\.ts$/.test(norm);
}

export function isInScopeProductionFile(relPath) {
  const norm = toPosixPath(relPath);
  if (!/\.(?:ts|tsx)$/.test(norm)) return false;
  if (norm.endsWith('.d.ts')) return false;
  if (/\.test\.(?:ts|tsx)$/.test(norm)) return false;
  for (const prefix of EXCLUDED_TOP_LEVEL_PREFIXES) {
    if (norm === prefix.slice(0, -1) || norm.startsWith(prefix)) return false;
  }
  const segments = norm.split('/');
  for (const seg of segments) {
    if (EXCLUDED_DIR_NAMES.has(seg)) return false;
  }
  return IN_SCOPE_FILE_SET.has(norm) || IN_SCOPE_ROOTS.some((root) => norm.startsWith(`${root}/`));
}

function walkDirectory(rootDir, relDir, predicate, results) {
  const absDir = join(rootDir, relDir);
  if (!existsSync(absDir)) return;
  let stat;
  try {
    stat = statSync(absDir);
  } catch {
    return;
  }
  if (!stat.isDirectory()) return;

  const entries = readdirSync(absDir, { withFileTypes: true }).sort((a, b) => compareStrings(a.name, b.name));
  for (const entry of entries) {
    const childRel = relDir ? `${relDir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (EXCLUDED_DIR_NAMES.has(entry.name)) continue;
      walkDirectory(rootDir, childRel, predicate, results);
    } else if (entry.isFile()) {
      const norm = toPosixPath(childRel);
      if (predicate(norm)) results.push(norm);
    }
  }
}

export function collectInScopeFiles(repoRoot) {
  const files = [];
  for (const scopeRoot of IN_SCOPE_ROOTS) {
    walkDirectory(repoRoot, scopeRoot, isInScopeProductionFile, files);
  }
  for (const scopeFile of IN_SCOPE_FILES) {
    if (existsSync(join(repoRoot, scopeFile)) && isInScopeProductionFile(scopeFile)) {
      files.push(toPosixPath(scopeFile));
    }
  }
  return [...new Set(files)].sort(compareStrings);
}

function isExternalConsumerFile(norm) {
  if (!/\.(?:ts|tsx|js|mjs|cjs)$/.test(norm)) return false;
  if (/\.test\.(?:ts|tsx|js|mjs|cjs)$/.test(norm)) return false;
  if (norm.startsWith('apps/android/android/') || norm.startsWith('apps/ios/ios/')) return false;
  return true;
}

function collectExternalConsumerFiles(repoRoot, inScopeSet) {
  const files = new Set();
  for (const rel of EXTERNAL_CONSUMER_FILES) {
    if (existsSync(join(repoRoot, rel))) {
      files.add(toPosixPath(rel));
    }
  }
  for (const root of EXTERNAL_CONSUMER_ROOTS) {
    const found = [];
    walkDirectory(repoRoot, root, isExternalConsumerFile, found);
    for (const f of found) {
      if (!inScopeSet.has(f)) files.add(f);
    }
  }
  return [...files].sort(compareStrings);
}

const TEST_WALK_EXCLUDED_DIRS = new Set([
  'dist',
  'generated',
  'vendor',
  '.expo',
  'web-build',
  'node_modules',
  '.git',
]);

function walkTestFiles(rootDir, relDir, results) {
  const absDir = join(rootDir, relDir);
  if (!existsSync(absDir)) return;
  let stat;
  try {
    stat = statSync(absDir);
  } catch {
    return;
  }
  if (!stat.isDirectory()) return;

  const entries = readdirSync(absDir, { withFileTypes: true }).sort((a, b) => compareStrings(a.name, b.name));
  for (const entry of entries) {
    const childRel = relDir ? `${relDir}/${entry.name}` : entry.name;
    const norm = toPosixPath(childRel);
    if (entry.isDirectory()) {
      if (TEST_WALK_EXCLUDED_DIRS.has(entry.name)) continue;
      if (norm === 'apps/harmony' || norm === 'apps/android/android' || norm === 'apps/ios/ios') continue;
      walkTestFiles(rootDir, childRel, results);
    } else if (entry.isFile()) {
      if (!/\.(?:ts|tsx|js|mjs|cjs)$/.test(norm) || norm.endsWith('.d.ts')) continue;
      const isTestFile = /\.test\.(?:ts|tsx|js|mjs|cjs)$/.test(norm) || norm.split('/').includes('tests');
      if (isTestFile) results.push(norm);
    }
  }
}

function collectTestFiles(repoRoot) {
  const files = [];
  for (const parent of ['packages', 'apps']) {
    walkTestFiles(repoRoot, parent, files);
  }
  return [...new Set(files)].sort(compareStrings);
}

function readJsonSafe(filePath) {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function scriptKindFromPath(ts, filePath) {
  if (filePath.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (filePath.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (filePath.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

// --- Per-File AST & Scanner Metrics ---

function isFunctionLikeNode(ts, node) {
  return ts.isFunctionDeclaration(node)
    || ts.isFunctionExpression(node)
    || ts.isArrowFunction(node)
    || ts.isMethodDeclaration(node)
    || ts.isGetAccessorDeclaration(node)
    || ts.isSetAccessorDeclaration(node)
    || ts.isConstructorDeclaration(node);
}

function getFunctionName(ts, node) {
  if (ts.isConstructorDeclaration(node)) return 'constructor';
  if ((ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isMethodDeclaration(node)
    || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) && node.name) {
    if (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) || ts.isNumericLiteral(node.name)) {
      return node.name.text;
    }
    return node.name.getText();
  }
  const parent = node.parent;
  if (parent) {
    if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
      return parent.name.text;
    }
    if (ts.isPropertyAssignment(parent) && (ts.isIdentifier(parent.name) || ts.isStringLiteral(parent.name))) {
      return parent.name.text;
    }
    if (ts.isPropertyDeclaration(parent) && (ts.isIdentifier(parent.name) || ts.isStringLiteral(parent.name))) {
      return parent.name.text;
    }
    if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      if (ts.isIdentifier(parent.left)) return parent.left.text;
      if (ts.isPropertyAccessExpression(parent.left)) return parent.left.name.text;
    }
  }
  return '<anonymous>';
}

function isCountedStatement(ts, node) {
  return ts.isStatement(node) && !ts.isBlock(node) && !ts.isEmptyStatement(node);
}

function analyzeFunctionBody(ts, fnNode) {
  const body = fnNode.body;
  if (!body) {
    return { cyclomatic: 1, maxNesting: 0, statements: 0 };
  }

  let cyclomatic = 1;
  let maxNesting = 0;
  let statements = ts.isBlock(body) ? 0 : 1;

  const visit = (node, depth) => {
    if (node !== body && isFunctionLikeNode(ts, node)) {
      return;
    }

    if (node !== body && isCountedStatement(ts, node)) {
      statements += 1;
    }

    if (ts.isIfStatement(node)) {
      cyclomatic += 1;
      const isElseIf = node.parent && ts.isIfStatement(node.parent) && node.parent.elseStatement === node;
      const nextDepth = isElseIf ? depth : depth + 1;
      if (nextDepth > maxNesting) maxNesting = nextDepth;
      visit(node.expression, nextDepth);
      visit(node.thenStatement, nextDepth);
      if (node.elseStatement) {
        visit(node.elseStatement, nextDepth);
      }
      return;
    }

    if (
      ts.isForStatement(node)
      || ts.isForInStatement(node)
      || ts.isForOfStatement(node)
      || ts.isWhileStatement(node)
      || ts.isDoStatement(node)
    ) {
      cyclomatic += 1;
      const nextDepth = depth + 1;
      if (nextDepth > maxNesting) maxNesting = nextDepth;
      ts.forEachChild(node, (child) => visit(child, nextDepth));
      return;
    }

    if (ts.isSwitchStatement(node) || ts.isTryStatement(node) || ts.isWithStatement(node)) {
      const nextDepth = depth + 1;
      if (nextDepth > maxNesting) maxNesting = nextDepth;
      ts.forEachChild(node, (child) => visit(child, nextDepth));
      return;
    }

    if (ts.isConditionalExpression(node) || ts.isCaseClause(node) || ts.isCatchClause(node)) {
      cyclomatic += 1;
    } else if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      if (
        op === ts.SyntaxKind.AmpersandAmpersandToken
        || op === ts.SyntaxKind.BarBarToken
        || op === ts.SyntaxKind.QuestionQuestionToken
      ) {
        cyclomatic += 1;
      }
    }

    ts.forEachChild(node, (child) => visit(child, depth));
  };

  visit(body, 0);
  return { cyclomatic, maxNesting, statements };
}

function extractAstTokensAndComments(ts, sourceFile, sourceText) {
  const codeLines = new Set();
  const tokens = [];
  const seenComments = new Set();
  const commentRanges = [];
  const jsxTextRanges = [];
  let tsIgnore = 0;
  let tsExpectError = 0;

  const collectCommentRanges = (ranges) => {
    if (!ranges) return;
    for (const range of ranges) {
      const key = `${range.pos}:${range.end}`;
      if (seenComments.has(key)) continue;
      seenComments.add(key);
      commentRanges.push(range);
    }
  };

  const visit = (node) => {
    collectCommentRanges(ts.getLeadingCommentRanges(sourceText, node.pos));
    collectCommentRanges(ts.getTrailingCommentRanges(sourceText, node.end));

    if (node.kind === ts.SyntaxKind.JSDoc || node.kind === ts.SyntaxKind.EndOfFileToken) {
      return;
    }

    if (node.kind === ts.SyntaxKind.JsxText && node.end > node.pos) {
      jsxTextRanges.push({ pos: node.pos, end: node.end });
    }

    const children = node.getChildren(sourceFile);
    if (children.length === 0) {
      if (node.kind === ts.SyntaxKind.SyntaxList) return;
      if (node.kind === ts.SyntaxKind.JsxText && node.containsOnlyTriviaWhiteSpaces) return;

      const start = node.getStart(sourceFile);
      const end = node.getEnd();
      if (end <= start) return;

      const rawText = sourceText.slice(start, end);
      const isJsxText = node.kind === ts.SyntaxKind.JsxText;
      const tokenText = isJsxText ? rawText.trim() : rawText;
      if (tokenText.length === 0) return;

      const startLine = sourceFile.getLineAndCharacterOfPosition(start).line + 1;
      const endLine = sourceFile.getLineAndCharacterOfPosition(Math.max(start, end - 1)).line + 1;
      let tokenLine = startLine;

      if (startLine === endLine) {
        if (rawText.trim().length > 0) codeLines.add(startLine);
      } else {
        const lineParts = rawText.split(/\r?\n/);
        let foundFirstNonEmpty = false;
        for (let i = 0; i < lineParts.length; i += 1) {
          if (lineParts[i].trim().length > 0) {
            const lineNum = startLine + i;
            codeLines.add(lineNum);
            if (!foundFirstNonEmpty) {
              tokenLine = lineNum;
              foundFirstNonEmpty = true;
            }
          }
        }
      }

      tokens.push({ key: `${node.kind}:${tokenText}`, line: tokenLine });
      return;
    }

    for (const child of children) {
      visit(child);
    }
  };

  visit(sourceFile);

  const overlapsJsxText = (range) => {
    let lo = 0;
    let hi = jsxTextRanges.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (jsxTextRanges[mid].end <= range.pos) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return lo < jsxTextRanges.length && jsxTextRanges[lo].pos < range.end;
  };

  for (const range of commentRanges) {
    if (jsxTextRanges.length > 0 && overlapsJsxText(range)) continue;
    const commentText = sourceText.slice(range.pos, range.end);
    const ignoreMatches = commentText.match(/@ts-ignore\b/g);
    if (ignoreMatches) tsIgnore += ignoreMatches.length;
    const expectMatches = commentText.match(/@ts-expect-error\b/g);
    if (expectMatches) tsExpectError += expectMatches.length;
  }

  return {
    sloc: codeLines.size,
    tokens,
    tsIgnore,
    tsExpectError,
  };
}

export function analyzeSingleFile(relPath, sourceText) {
  const ts = loadTypeScript();
  const normPath = toPosixPath(relPath);
  const sourceFile = ts.createSourceFile(
    normPath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFromPath(ts, normPath),
  );

  const { sloc, tokens, tsIgnore, tsExpectError } = extractAstTokensAndComments(ts, sourceFile, sourceText);

  let astStatements = 0;
  let explicitAny = 0;
  let asAny = 0;
  let asUnknownCast = 0;
  const functions = [];

  const unwrapParens = (expr) => {
    let cur = expr;
    while (ts.isParenthesizedExpression(cur)) {
      cur = cur.expression;
    }
    return cur;
  };

  const visit = (node) => {
    if (isCountedStatement(ts, node)) {
      astStatements += 1;
    }

    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      const parent = node.parent;
      if (parent && (ts.isAsExpression(parent) || ts.isTypeAssertionExpression(parent)) && parent.type === node) {
        asAny += 1;
      } else {
        explicitAny += 1;
      }
    }

    if (
      (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node))
      && node.type.kind !== ts.SyntaxKind.AnyKeyword
      && node.type.kind !== ts.SyntaxKind.UnknownKeyword
    ) {
      const inner = unwrapParens(node.expression);
      if (
        (ts.isAsExpression(inner) || ts.isTypeAssertionExpression(inner))
        && inner.type.kind === ts.SyntaxKind.UnknownKeyword
      ) {
        asUnknownCast += 1;
      }
    }

    if (isFunctionLikeNode(ts, node) && node.body) {
      const metrics = analyzeFunctionBody(ts, node);
      const startLine = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
      functions.push({
        file: normPath,
        name: getFunctionName(ts, node),
        line: startLine,
        cyclomatic: metrics.cyclomatic,
        maxNesting: metrics.maxNesting,
        statements: metrics.statements,
      });
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);

  return {
    file: normPath,
    sloc,
    astStatements,
    tokens,
    functions,
    escapeHatches: {
      explicitAny,
      asAny,
      asUnknownCast,
      tsIgnore,
      tsExpectError,
      total: explicitAny + asAny + asUnknownCast + tsIgnore + tsExpectError,
    },
    sourceFile,
  };
}

// --- Duplicate Token Block Detection (Rolling Hash, >= 80 tokens) ---

const HASH_MOD_1 = 1000000007n;
const HASH_MOD_2 = 1000000009n;
const HASH_BASE_1 = 911382323n;
const HASH_BASE_2 = 972663749n;

function modPow(base, exp, mod) {
  let result = 1n;
  let b = base % mod;
  let e = BigInt(exp);
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

export function detectDuplicateBlocks(fileTokenStreams, minTokens = DUPLICATE_MIN_TOKENS) {
  const tokenToId = new Map();
  let nextTokenId = 1;
  const encodedFiles = fileTokenStreams.map((entry) => {
    const ids = new Int32Array(entry.tokens.length);
    const lines = new Int32Array(entry.tokens.length);
    for (let i = 0; i < entry.tokens.length; i += 1) {
      const tok = entry.tokens[i];
      let id = tokenToId.get(tok.key);
      if (id === undefined) {
        id = nextTokenId;
        nextTokenId += 1;
        tokenToId.set(tok.key, id);
      }
      ids[i] = id;
      lines[i] = tok.line;
    }
    return { file: entry.file, ids, lines };
  });

  const totalTokens = encodedFiles.reduce((sum, f) => sum + f.ids.length, 0);
  if (totalTokens < minTokens) {
    return {
      totalTokens,
      duplicatedTokens: 0,
      duplicatedTokenRatioPct: 0,
      duplicateBlocksCount: 0,
      blocks: [],
    };
  }

  const pow1 = modPow(HASH_BASE_1, minTokens - 1, HASH_MOD_1);
  const pow2 = modPow(HASH_BASE_2, minTokens - 1, HASH_MOD_2);
  const windowBuckets = new Map();

  for (let fileIdx = 0; fileIdx < encodedFiles.length; fileIdx += 1) {
    const { ids } = encodedFiles[fileIdx];
    if (ids.length < minTokens) continue;
    let h1 = 0n;
    let h2 = 0n;
    for (let i = 0; i < minTokens; i += 1) {
      const v = BigInt(ids[i]);
      h1 = (h1 * HASH_BASE_1 + v) % HASH_MOD_1;
      h2 = (h2 * HASH_BASE_2 + v) % HASH_MOD_2;
    }
    for (let start = 0; start <= ids.length - minTokens; start += 1) {
      const key = `${h1}:${h2}`;
      let bucket = windowBuckets.get(key);
      if (!bucket) {
        bucket = [];
        windowBuckets.set(key, bucket);
      }
      bucket.push({ fileIdx, start });

      if (start + minTokens < ids.length) {
        const outVal = BigInt(ids[start]);
        const inVal = BigInt(ids[start + minTokens]);
        h1 = ((h1 - (outVal * pow1) % HASH_MOD_1 + HASH_MOD_1) * HASH_BASE_1 + inVal) % HASH_MOD_1;
        h2 = ((h2 - (outVal * pow2) % HASH_MOD_2 + HASH_MOD_2) * HASH_BASE_2 + inVal) % HASH_MOD_2;
      }
    }
  }

  const duplicatedMasks = encodedFiles.map((f) => new Uint8Array(f.ids.length));
  const blockClusters = new Map();

  const windowsEqual = (fA, sA, fB, sB, len) => {
    const idsA = encodedFiles[fA].ids;
    const idsB = encodedFiles[fB].ids;
    for (let i = 0; i < len; i += 1) {
      if (idsA[sA + i] !== idsB[sB + i]) return false;
    }
    return true;
  };

  for (const bucket of windowBuckets.values()) {
    if (bucket.length < 2) continue;

    for (let i = 0; i < bucket.length - 1; i += 1) {
      const anchor = bucket[i];
      const anchorIds = encodedFiles[anchor.fileIdx].ids;

      for (let j = i + 1; j < bucket.length; j += 1) {
        const cand = bucket[j];
        // Prevent self-overlapping match in the same file.
        if (cand.fileIdx === anchor.fileIdx && cand.start < anchor.start + minTokens) continue;
        // Only extend from maximal left boundary to avoid redundant sub-windows.
        const candIds = encodedFiles[cand.fileIdx].ids;
        if (
          anchor.start > 0
          && cand.start > 0
          && anchorIds[anchor.start - 1] === candIds[cand.start - 1]
        ) {
          continue;
        }
        if (!windowsEqual(anchor.fileIdx, anchor.start, cand.fileIdx, cand.start, minTokens)) {
          continue;
        }

        let len = minTokens;
        while (
          anchor.start + len < anchorIds.length
          && cand.start + len < candIds.length
          && anchorIds[anchor.start + len] === candIds[cand.start + len]
        ) {
          if (cand.fileIdx === anchor.fileIdx && anchor.start + len >= cand.start) break;
          len += 1;
        }

        // Mark covered tokens for both occurrences.
        const maskA = duplicatedMasks[anchor.fileIdx];
        const maskB = duplicatedMasks[cand.fileIdx];
        for (let k = 0; k < len; k += 1) {
          maskA[anchor.start + k] = 1;
          maskB[cand.start + k] = 1;
        }

        // Cluster maximal duplicate blocks by canonical token sequence hash + length.
        let seqH1 = 0n;
        let seqH2 = 0n;
        for (let k = 0; k < len; k += 1) {
          const v = BigInt(anchorIds[anchor.start + k]);
          seqH1 = (seqH1 * HASH_BASE_1 + v) % HASH_MOD_1;
          seqH2 = (seqH2 * HASH_BASE_2 + v) % HASH_MOD_2;
        }
        const clusterKey = `${len}:${seqH1}:${seqH2}`;
        let cluster = blockClusters.get(clusterKey);
        if (!cluster) {
          cluster = { tokens: len, locations: new Map() };
          blockClusters.set(clusterKey, cluster);
        }

        const addLocation = (fileIdx, startTok) => {
          const enc = encodedFiles[fileIdx];
          const startLine = enc.lines[startTok];
          const endLine = enc.lines[startTok + len - 1];
          const locKey = `${enc.file}:${startTok}`;
          if (!cluster.locations.has(locKey)) {
            cluster.locations.set(locKey, {
              file: enc.file,
              fileIdx,
              startLine,
              endLine,
              tokenOffset: startTok,
            });
          }
        };
        addLocation(anchor.fileIdx, anchor.start);
        addLocation(cand.fileIdx, cand.start);
      }
    }
  }

  let duplicatedTokens = 0;
  for (const mask of duplicatedMasks) {
    for (let i = 0; i < mask.length; i += 1) {
      if (mask[i] === 1) duplicatedTokens += 1;
    }
  }

  // Sort candidate clusters longest-first and suppress shorter clusters whose
  // locations are all completely contained within already-accepted longer blocks.
  const candidateClusters = [...blockClusters.values()]
    .map((cluster) => {
      const locations = [...cluster.locations.values()].sort((a, b) => (
        compareStrings(a.file, b.file) || a.startLine - b.startLine || a.tokenOffset - b.tokenOffset
      ));
      return {
        tokens: cluster.tokens,
        locations,
      };
    })
    .filter((c) => c.locations.length >= 2)
    .sort((a, b) => (
      b.tokens - a.tokens
      || b.locations.length - a.locations.length
      || compareStrings(a.locations[0].file, b.locations[0].file)
      || a.locations[0].tokenOffset - b.locations[0].tokenOffset
    ));

  const acceptedIntervalsByFile = new Map();
  const blocks = [];

  for (const cluster of candidateClusters) {
    const allSubsumed = cluster.locations.every((loc) => {
      const intervals = acceptedIntervalsByFile.get(loc.fileIdx);
      if (!intervals) return false;
      const locEnd = loc.tokenOffset + cluster.tokens;
      return intervals.some(
        (iv) => iv.tokens > cluster.tokens && iv.start <= loc.tokenOffset && locEnd <= iv.end,
      );
    });
    if (allSubsumed) continue;

    for (const loc of cluster.locations) {
      let intervals = acceptedIntervalsByFile.get(loc.fileIdx);
      if (!intervals) {
        intervals = [];
        acceptedIntervalsByFile.set(loc.fileIdx, intervals);
      }
      intervals.push({
        start: loc.tokenOffset,
        end: loc.tokenOffset + cluster.tokens,
        tokens: cluster.tokens,
      });
    }

    blocks.push({
      tokens: cluster.tokens,
      occurrences: cluster.locations.length,
      locations: cluster.locations.map(({ file, startLine, endLine }) => ({ file, startLine, endLine })),
    });
  }

  blocks.sort((a, b) => (
    b.tokens * b.occurrences - a.tokens * a.occurrences
    || b.tokens - a.tokens
    || compareStrings(a.locations[0].file, b.locations[0].file)
    || a.locations[0].startLine - b.locations[0].startLine
  ));

  const duplicatedTokenRatioPct = totalTokens > 0
    ? Math.round((duplicatedTokens / totalTokens) * 10000) / 100
    : 0;

  return {
    totalTokens,
    duplicatedTokens,
    duplicatedTokenRatioPct,
    duplicateBlocksCount: blocks.length,
    blocks,
  };
}

// --- Workspace Reference Graph (Unused Files & Unused Internal Exports) ---

function hasExportModifier(ts, node) {
  return Boolean(node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
}

function hasDefaultModifier(ts, node) {
  return Boolean(node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword));
}

function unwrapExpr(ts, node) {
  let current = node;
  while (
    ts.isParenthesizedExpression(current)
    || ts.isAsExpression(current)
    || ts.isSatisfiesExpression(current)
    || ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function staticStringLiteral(ts, node) {
  const expr = unwrapExpr(ts, node);
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    return expr.text;
  }
  return null;
}

function collectBindingNames(ts, bindingName, out) {
  if (ts.isIdentifier(bindingName)) {
    out.push(bindingName.text);
  } else if (ts.isObjectBindingPattern(bindingName) || ts.isArrayBindingPattern(bindingName)) {
    for (const el of bindingName.elements) {
      if (ts.isBindingElement(el)) {
        collectBindingNames(ts, el.name, out);
      }
    }
  }
}

export function extractModuleSurface(relPath, sourceText) {
  const ts = loadTypeScript();
  const normPath = toPosixPath(relPath);
  const sf = ts.createSourceFile(
    normPath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFromPath(ts, normPath),
  );

  // Declared exports in this file: Map<exportName, { name, line, kind }>
  const declaredExports = new Map();
  // Imports: Array<{ specifier, importedNames: Set<string>, namespaceImport: boolean, sideEffectOnly: boolean }>
  const imports = [];
  // Re-exports: Array<{ specifier, names: Map<exportedName, originalName>, star: boolean, starAs: string | null }>
  const reExports = [];

  const addExport = (name, node, kind) => {
    if (!declaredExports.has(name)) {
      const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
      declaredExports.set(name, { name, line, kind });
    }
  };

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const specifier = stmt.moduleSpecifier.text;
      const clause = stmt.importClause;
      const importedNames = new Set();
      let namespaceImport = false;
      if (!clause) {
        imports.push({ specifier, importedNames, namespaceImport: false, sideEffectOnly: true });
      } else {
        if (clause.name) importedNames.add('default');
        if (clause.namedBindings) {
          if (ts.isNamespaceImport(clause.namedBindings)) {
            namespaceImport = true;
          } else if (ts.isNamedImports(clause.namedBindings)) {
            for (const el of clause.namedBindings.elements) {
              const original = (el.propertyName ?? el.name).text;
              importedNames.add(original);
            }
          }
        }
        imports.push({ specifier, importedNames, namespaceImport, sideEffectOnly: false });
      }
    } else if (ts.isExportDeclaration(stmt)) {
      const specifier = stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)
        ? stmt.moduleSpecifier.text
        : null;
      if (specifier) {
        if (!stmt.exportClause) {
          reExports.push({ specifier, names: new Map(), star: true, starAs: null });
        } else if (ts.isNamespaceExport(stmt.exportClause)) {
          const starAs = stmt.exportClause.name.text;
          reExports.push({ specifier, names: new Map(), star: true, starAs });
          addExport(starAs, stmt, 'namespace-reexport');
        } else if (ts.isNamedExports(stmt.exportClause)) {
          const names = new Map();
          for (const el of stmt.exportClause.elements) {
            const orig = (el.propertyName ?? el.name).text;
            const exported = el.name.text;
            names.set(exported, orig);
          }
          reExports.push({ specifier, names, star: false, starAs: null });
        }
      } else if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
        for (const el of stmt.exportClause.elements) {
          addExport(el.name.text, el, 'named-export');
        }
      }
    } else if (ts.isExportAssignment(stmt)) {
      addExport('default', stmt, 'default-export');
    } else if (hasExportModifier(ts, stmt)) {
      if (hasDefaultModifier(ts, stmt)) {
        addExport('default', stmt, 'default-export');
      } else if (ts.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          const names = [];
          collectBindingNames(ts, decl.name, names);
          for (const name of names) {
            addExport(name, decl, 'variable');
          }
        }
      } else if (
        ts.isFunctionDeclaration(stmt)
        || ts.isClassDeclaration(stmt)
        || ts.isInterfaceDeclaration(stmt)
        || ts.isTypeAliasDeclaration(stmt)
        || ts.isEnumDeclaration(stmt)
        || ts.isModuleDeclaration(stmt)
      ) {
        if (stmt.name && ts.isIdentifier(stmt.name)) {
          const kind = ts.isInterfaceDeclaration(stmt)
            ? 'interface'
            : ts.isTypeAliasDeclaration(stmt)
              ? 'type'
              : ts.isFunctionDeclaration(stmt)
                ? 'function'
                : ts.isClassDeclaration(stmt)
                  ? 'class'
                  : ts.isEnumDeclaration(stmt)
                    ? 'enum'
                    : 'module';
          addExport(stmt.name.text, stmt, kind);
        }
      }
    }
  }

  // Also scan dynamic import(...) and require(...) and import("...").Type
  const scanDynamic = (node) => {
    if (ts.isCallExpression(node) && node.arguments.length >= 1) {
      const isDynImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require';
      if (isDynImport || isRequire) {
        const spec = staticStringLiteral(ts, node.arguments[0]);
        if (spec) {
          imports.push({ specifier: spec, importedNames: new Set(), namespaceImport: true, sideEffectOnly: false });
        }
      }
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      const spec = node.argument.literal.text;
      const importedNames = new Set();
      let namespaceImport = false;
      if (node.qualifier && ts.isIdentifier(node.qualifier)) {
        importedNames.add(node.qualifier.text);
      } else {
        namespaceImport = true;
      }
      imports.push({ specifier: spec, importedNames, namespaceImport, sideEffectOnly: false });
    }
    ts.forEachChild(node, scanDynamic);
  };
  scanDynamic(sf);

  return { file: normPath, declaredExports, imports, reExports };
}

export function buildWorkspacePackageMap(repoRoot) {
  const pkgMap = new Map(); // packageName -> Array<{ dir, pkg }>
  const dirs = [''];
  for (const parent of ['packages', 'apps']) {
    const absParent = join(repoRoot, parent);
    if (!existsSync(absParent)) continue;
    const entries = readdirSync(absParent, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .sort((a, b) => compareStrings(a.name, b.name));
    for (const entry of entries) {
      dirs.push(`${parent}/${entry.name}`);
    }
  }
  for (const dir of dirs) {
    const pkg = readJsonSafe(join(repoRoot, dir, 'package.json'));
    if (pkg && typeof pkg.name === 'string') {
      let list = pkgMap.get(pkg.name);
      if (!list) {
        list = [];
        pkgMap.set(pkg.name, list);
      }
      // Prefer packages/plugin ahead of root when both share the same name (ds-harness-remote).
      if (dir === 'packages/plugin') {
        list.unshift({ dir, pkg });
      } else {
        list.push({ dir, pkg });
      }
    }
  }
  return pkgMap;
}

function mapDistOrBuildPathToSource(relPath, knownFilesSet) {
  const norm = toPosixPath(relPath);
  const clean = norm === '.' ? '' : norm.replace(/\/+$/, '');
  if (clean && knownFilesSet.has(clean)) return clean;

  if (!clean) {
    for (const cand of ['index.ts', 'index.tsx', 'index.js', 'index.mjs']) {
      if (knownFilesSet.has(cand)) return cand;
    }
    return null;
  }

  const candidates = [];
  // Map ./dist/foo.js -> ./src/foo.ts or ./src/foo.tsx
  if (clean.includes('/dist/')) {
    const asSrc = clean.replace('/dist/', '/src/');
    const stripped = asSrc.replace(/\.(?:m?js|cjs|d\.ts)$/, '');
    candidates.push(`${stripped}.ts`, `${stripped}.tsx`, `${stripped}/index.ts`, `${stripped}/index.tsx`);
    if (stripped.endsWith('/client.github')) {
      const base = stripped.slice(0, -'.github'.length);
      candidates.push(`${base}.ts`, `${base}.tsx`);
    }
  }

  // Strip .js/.jsx/.mjs/.cjs extension and try .ts/.tsx
  const strippedExt = clean.replace(/\.(?:m?js|cjs|jsx)$/, '');
  candidates.push(
    `${strippedExt}.ts`,
    `${strippedExt}.tsx`,
    `${strippedExt}.js`,
    `${strippedExt}.mjs`,
    `${strippedExt}/index.ts`,
    `${strippedExt}/index.tsx`,
    `${strippedExt}/index.js`,
  );

  for (const cand of candidates) {
    if (knownFilesSet.has(cand)) return cand;
  }
  return null;
}

export function resolveImportSpecifier(fromRelPath, specifier, workspacePackages, knownFilesSet) {
  if (!specifier || typeof specifier !== 'string') return null;

  // Relative import
  if (specifier.startsWith('.')) {
    const fromDir = dirname(fromRelPath);
    const joined = toPosixPath(join(fromDir === '.' ? '' : fromDir, specifier));
    return mapDistOrBuildPathToSource(joined, knownFilesSet);
  }

  // Workspace package import (exact or subpath)
  for (const [pkgName, entry] of workspacePackages.entries()) {
    const infos = Array.isArray(entry) ? entry : [entry];
    if (specifier === pkgName) {
      for (const info of infos) {
        const baseDir = info.dir;
        const mainTarget = info.pkg.main || info.pkg.exports?.['.']?.import || info.pkg.exports?.['.']?.default || 'src/index.ts';
        const targetStr = typeof mainTarget === 'string' ? mainTarget : 'src/index.ts';
        const joined = toPosixPath(join(baseDir, targetStr));
        const resolved = mapDistOrBuildPathToSource(joined, knownFilesSet)
          || mapDistOrBuildPathToSource(toPosixPath(join(baseDir, 'src/index.ts')), knownFilesSet);
        if (resolved) return resolved;
      }
      return null;
    }
    if (specifier.startsWith(`${pkgName}/`)) {
      const subpath = specifier.slice(pkgName.length + 1);
      for (const info of infos) {
        const baseDir = info.dir;
        const exportsObj = info.pkg.exports;
        if (exportsObj && typeof exportsObj === 'object') {
          const direct = exportsObj[`./${subpath}`];
          if (typeof direct === 'string') {
            const resolved = mapDistOrBuildPathToSource(toPosixPath(join(baseDir, direct)), knownFilesSet);
            if (resolved) return resolved;
          }
        }
        // Try src/<subpath> and <subpath> directly
        const resolved = mapDistOrBuildPathToSource(toPosixPath(join(baseDir, 'src', subpath)), knownFilesSet)
          || mapDistOrBuildPathToSource(toPosixPath(join(baseDir, subpath)), knownFilesSet);
        if (resolved) return resolved;
      }
      return null;
    }
  }

  return null;
}

export function collectEntrypointFiles(repoRoot, workspacePackages, knownFilesSet) {
  const entrypoints = new Set();

  const addTarget = (baseDir, target) => {
    if (typeof target !== 'string' || target.includes('*')) return;
    const joined = toPosixPath(join(baseDir, target));
    const resolved = mapDistOrBuildPathToSource(joined, knownFilesSet);
    if (resolved) entrypoints.add(resolved);
  };

  const walkExportField = (baseDir, value) => {
    if (typeof value === 'string') {
      addTarget(baseDir, value);
    } else if (value && typeof value === 'object') {
      for (const nested of Object.values(value)) {
        walkExportField(baseDir, nested);
      }
    }
  };

  const addPackageEntrypoints = (dir, pkg) => {
    if (!pkg || typeof pkg !== 'object') return;
    addTarget(dir, pkg.main);
    if (pkg.bin && typeof pkg.bin === 'object') {
      for (const b of Object.values(pkg.bin)) addTarget(dir, b);
    }
    walkExportField(dir, pkg.exports);
  };

  const inspectContractManifests = (dir) => {
    // dsh-plugin.json facets.*.entry
    const dshManifest = readJsonSafe(join(repoRoot, dir, 'dsh-plugin.json'));
    if (dshManifest?.facets && typeof dshManifest.facets === 'object') {
      for (const facet of Object.values(dshManifest.facets)) {
        if (facet && typeof facet.entry === 'string') {
          addTarget(dir, facet.entry);
        }
      }
    }

    // cordis.patch.yml referenced plugin ids/names
    const cordisPath = join(repoRoot, dir, 'cordis.patch.yml');
    if (existsSync(cordisPath)) {
      try {
        const yml = readFileSync(cordisPath, 'utf8');
        const matches = yml.matchAll(/^\s*-?\s*(?:id|name):\s*['"]?([^'"\s#]+)['"]?/gm);
        for (const match of matches) {
          const pluginId = match[1];
          const pkgEntries = workspacePackages.get(pluginId);
          if (pkgEntries) {
            const list = Array.isArray(pkgEntries) ? pkgEntries : [pkgEntries];
            for (const item of list) {
              addPackageEntrypoints(item.dir, item.pkg);
            }
          }
        }
      } catch {
        // Ignore unreadable cordis patch files
      }
    }
  };

  // Root package.json + contract manifests
  const rootPkg = readJsonSafe(join(repoRoot, 'package.json'));
  addPackageEntrypoints('', rootPkg);
  inspectContractManifests('');

  // All workspace packages (preserving multiple packages that share a name)
  for (const entry of workspacePackages.values()) {
    const list = Array.isArray(entry) ? entry : [entry];
    for (const { dir, pkg } of list) {
      addPackageEntrypoints(dir, pkg);
      inspectContractManifests(dir);
    }
  }

  // Build config / script entrypoints (esbuild, vite, server main, plugin bundles)
  const explicitBuildEntries = [
    'packages/plugin/src/index.ts',
    'packages/plugin/src/client.ts',
    'packages/plugin/src/client/page-globals.ts',
    'packages/plugin/src/version.ts',
    'packages/protocol/src/index.ts',
    'packages/crypto/src/index.ts',
    'packages/webrtc/src/index.ts',
    'packages/client-core/src/index.ts',
    'packages/app-core/App.tsx',
    'packages/tui-plugin/src/index.ts',
    'apps/server/src/main.ts',
    'apps/server/web/src/main.tsx',
    'apps/browser/src/popup.ts',
    'apps/browser/src/background.ts',
  ];
  for (const rel of explicitBuildEntries) {
    if (knownFilesSet.has(rel)) entrypoints.add(rel);
  }

  return entrypoints;
}

function propagateSymbolUsage({
  importSourceFiles,
  barrelFiles,
  surfaces,
  workspacePackages,
  knownFilesSet,
  initialWildcardAll = new Set(),
}) {
  // Files where ALL exports (including `default`) are used/protected.
  const wildcardAllUsedFiles = new Set(initialWildcardAll);
  // Files where all NAMED exports (excluding `default`) are used via `export *`.
  const wildcardNamedUsedFiles = new Set();
  // Specific used exported symbol names per file: Map<file, Set<string>>.
  const usedSymbolsByFile = new Map();

  const markSymbolUsed = (file, name) => {
    let set = usedSymbolsByFile.get(file);
    if (!set) {
      set = new Set();
      usedSymbolsByFile.set(file, set);
    }
    if (set.has(name)) return false;
    set.add(name);
    return true;
  };

  // Record direct imports from all importSourceFiles.
  for (const file of importSourceFiles) {
    const surface = surfaces.get(file);
    if (!surface) continue;
    for (const imp of surface.imports) {
      const target = resolveImportSpecifier(file, imp.specifier, workspacePackages, knownFilesSet);
      if (!target) continue;
      if (imp.namespaceImport) {
        wildcardAllUsedFiles.add(target);
      } else {
        for (const name of imp.importedNames) {
          markSymbolUsed(target, name);
        }
      }
    }
  }

  // Fixed-point propagation through re-exports (`export { a } from` / `export * from` / `export * as NS from`).
  let changed = true;
  while (changed) {
    changed = false;
    for (const file of barrelFiles) {
      const surface = surfaces.get(file);
      if (!surface || surface.reExports.length === 0) continue;
      const fileWildcardAll = wildcardAllUsedFiles.has(file);
      const fileWildcardNamed = fileWildcardAll || wildcardNamedUsedFiles.has(file);
      const fileUsedNames = usedSymbolsByFile.get(file);
      if (!fileWildcardNamed && !fileUsedNames) continue;

      for (const reExp of surface.reExports) {
        const target = resolveImportSpecifier(file, reExp.specifier, workspacePackages, knownFilesSet);
        if (!target) continue;

        if (reExp.star) {
          if (reExp.starAs) {
            if (fileWildcardNamed || fileUsedNames?.has(reExp.starAs)) {
              if (!wildcardAllUsedFiles.has(target)) {
                wildcardAllUsedFiles.add(target);
                changed = true;
              }
            }
          } else if (fileWildcardNamed) {
            if (!wildcardNamedUsedFiles.has(target)) {
              wildcardNamedUsedFiles.add(target);
              changed = true;
            }
          } else if (fileUsedNames) {
            for (const name of fileUsedNames) {
              // ES module `export *` never re-exports `default`.
              if (name === 'default') continue;
              if (markSymbolUsed(target, name)) {
                changed = true;
              }
            }
          }
        } else {
          for (const [exportedName, origName] of reExp.names.entries()) {
            const exportedIsUsed = (exportedName === 'default' ? fileWildcardAll : fileWildcardNamed)
              || fileUsedNames?.has(exportedName);
            if (exportedIsUsed && markSymbolUsed(target, origName)) {
              changed = true;
            }
          }
        }
      }
    }
  }

  return { wildcardAllUsedFiles, wildcardNamedUsedFiles, usedSymbolsByFile };
}

export function analyzeWorkspaceGraph({
  inScopeFiles,
  externalFiles = [],
  testFiles = [],
  fileContents,
  workspacePackages = new Map(),
  entrypointFiles = new Set(),
}) {
  const inScopeSet = new Set(inScopeFiles.map(toPosixPath));
  const normExternalFiles = externalFiles.map(toPosixPath);
  const normTestFiles = testFiles.map(toPosixPath);
  const prodKnownFiles = [...new Set([...inScopeSet, ...normExternalFiles])].sort(compareStrings);
  const knownFilesSet = new Set(prodKnownFiles);

  const surfaces = new Map();
  for (const file of [...new Set([...prodKnownFiles, ...normTestFiles])].sort(compareStrings)) {
    const content = fileContents.get(file);
    if (typeof content !== 'string') continue;
    surfaces.set(file, extractModuleSurface(file, content));
  }

  // 1. Reachability graph for unused_source_files (production + external consumers only)
  const roots = new Set();
  for (const ep of entrypointFiles) {
    if (knownFilesSet.has(ep)) roots.add(ep);
  }
  for (const ext of normExternalFiles) {
    if (knownFilesSet.has(ext)) roots.add(ext);
  }

  const reachableFiles = new Set();
  const queue = [...roots];
  while (queue.length > 0) {
    const current = queue.shift();
    if (reachableFiles.has(current)) continue;
    reachableFiles.add(current);
    const surface = surfaces.get(current);
    if (!surface) continue;

    for (const imp of surface.imports) {
      const target = resolveImportSpecifier(current, imp.specifier, workspacePackages, knownFilesSet);
      if (target && !reachableFiles.has(target)) queue.push(target);
    }
    for (const reExp of surface.reExports) {
      const target = resolveImportSpecifier(current, reExp.specifier, workspacePackages, knownFilesSet);
      if (target && !reachableFiles.has(target)) queue.push(target);
    }
  }

  const unusedSourceFiles = [...inScopeSet]
    .filter((f) => !reachableFiles.has(f))
    .sort(compareStrings);

  // 2. Symbol-level usage & protected contract boundary propagation (production)
  const protectedFiles = new Set(entrypointFiles);
  const prodUsage = propagateSymbolUsage({
    importSourceFiles: reachableFiles,
    barrelFiles: reachableFiles,
    surfaces,
    workspacePackages,
    knownFilesSet,
    initialWildcardAll: protectedFiles,
  });

  // 3. Test-only usage pass so exports imported directly by unit tests are reported separately
  const testUsage = normTestFiles.length > 0
    ? propagateSymbolUsage({
      importSourceFiles: normTestFiles,
      barrelFiles: prodKnownFiles,
      surfaces,
      workspacePackages,
      knownFilesSet,
      initialWildcardAll: new Set(),
    })
    : {
      wildcardAllUsedFiles: new Set(),
      wildcardNamedUsedFiles: new Set(),
      usedSymbolsByFile: new Map(),
    };

  // Collect unused internal exports vs test-only exports (excluding protected contracts & protocol legacy types/schemas)
  const unusedInternalExports = [];
  const testOnlyExports = [];
  for (const file of [...inScopeSet].sort(compareStrings)) {
    if (protectedFiles.has(file) || prodUsage.wildcardAllUsedFiles.has(file)) continue;
    const surface = surfaces.get(file);
    if (!surface) continue;
    const prodUsedSet = prodUsage.usedSymbolsByFile.get(file) ?? new Set();
    const prodWildcardNamed = prodUsage.wildcardNamedUsedFiles.has(file);

    const testUsedSet = testUsage.usedSymbolsByFile.get(file) ?? new Set();
    const testWildcardAll = testUsage.wildcardAllUsedFiles.has(file);
    const testWildcardNamed = testWildcardAll || testUsage.wildcardNamedUsedFiles.has(file);

    // Protected contract boundary: legacy/backward-compatibility types & schemas in packages/protocol
    const isProtocolPackage = file.startsWith('packages/protocol/src/');

    for (const exp of [...surface.declaredExports.values()].sort((a, b) => a.line - b.line || compareStrings(a.name, b.name))) {
      if (prodUsedSet.has(exp.name)) continue;
      if (exp.name !== 'default' && prodWildcardNamed) continue;
      if (isProtocolPackage && (exp.kind === 'type' || exp.kind === 'interface' || /schema/i.test(exp.name))) {
        continue;
      }

      const item = {
        file,
        symbol: exp.name,
        kind: exp.kind,
        line: exp.line,
      };
      const usedByTest = testUsedSet.has(exp.name)
        || (exp.name === 'default' ? testWildcardAll : testWildcardNamed);
      if (usedByTest) {
        testOnlyExports.push(item);
      } else {
        unusedInternalExports.push(item);
      }
    }
  }

  return {
    unusedSourceFiles,
    unusedInternalExports,
    testOnlyExports,
    reachableFilesCount: reachableFiles.size,
    entrypointCount: entrypointFiles.size,
  };
}

// --- Oxlint Execution (Cross-Platform) ---

function resolveOxlintBin() {
  const require = createRequire(import.meta.url);
  const pkgPath = require.resolve('oxlint/package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const binEntry = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.oxlint;
  if (!binEntry) {
    throw new Error('Could not resolve oxlint binary entry from oxlint/package.json');
  }
  return {
    binPath: resolve(dirname(pkgPath), binEntry),
    version: pkg.version ?? 'unknown',
  };
}

export function normalizeOxlintFilename(filename, repoRoot) {
  if (!filename) return '';
  const normFile = String(filename).replace(/\\/g, '/');
  const normRoot = String(repoRoot).replace(/\\/g, '/').replace(/\/+$/, '');
  const isAbsolute = normFile.startsWith('/') || /^[A-Za-z]:\//.test(normFile);
  if (!isAbsolute) {
    return toPosixPath(normFile);
  }
  const cmpFile = /^[A-Za-z]:\//.test(normFile)
    ? `${normFile[0].toLowerCase()}${normFile.slice(1)}`
    : normFile;
  const cmpRoot = /^[A-Za-z]:\//.test(normRoot)
    ? `${normRoot[0].toLowerCase()}${normRoot.slice(1)}`
    : normRoot;
  if (cmpFile.startsWith(`${cmpRoot}/`)) {
    return toPosixPath(normFile.slice(normRoot.length + 1));
  }
  return toPosixPath(normFile);
}

export function summarizeOxlintOutput(stdout, { repoRoot, inScopeSet, exitCode = 0, stderr = '' }) {
  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch (parseErr) {
    const stderrHint = stderr ? `; stderr: ${stderr.slice(0, 500)}` : '';
    throw new Error(
      `Failed to parse oxlint JSON output (exitCode=${exitCode}): ${parseErr instanceof Error ? parseErr.message : String(parseErr)}${stderrHint}`,
    );
  }

  const rawDiagnostics = Array.isArray(parsed?.diagnostics) ? parsed.diagnostics : [];
  const filtered = [];
  const warningsByFileMap = new Map();
  const errorsByFileMap = new Map();
  const emptyFilenameDiagnostics = [];
  const outOfScopeErrorDiagnostics = [];
  let totalWarnings = 0;
  let totalErrors = 0;

  for (const diag of rawDiagnostics) {
    const relFile = normalizeOxlintFilename(diag?.filename, repoRoot);
    const rawSeverity = String(diag?.severity ?? '').toLowerCase();
    const code = diag?.code ?? 'unknown';
    const message = diag?.message ?? '';

    if (!relFile) {
      emptyFilenameDiagnostics.push({ severity: rawSeverity || 'error', code, message });
      continue;
    }

    if (!inScopeSet.has(relFile)) {
      if (rawSeverity !== 'warning') {
        outOfScopeErrorDiagnostics.push({ file: relFile, severity: rawSeverity || 'error', code, message });
      }
      continue;
    }

    const line = diag?.labels?.[0]?.span?.line ?? 0;
    const entry = {
      file: relFile,
      line,
      severity: rawSeverity || 'unknown',
      code,
      message,
    };
    filtered.push(entry);

    if (entry.severity === 'warning') {
      totalWarnings += 1;
      let fileStat = warningsByFileMap.get(relFile);
      if (!fileStat) {
        fileStat = { file: relFile, warnings: 0, rules: {} };
        warningsByFileMap.set(relFile, fileStat);
      }
      fileStat.warnings += 1;
      fileStat.rules[entry.code] = (fileStat.rules[entry.code] ?? 0) + 1;
    } else if (entry.severity === 'error') {
      totalErrors += 1;
      let fileStat = errorsByFileMap.get(relFile);
      if (!fileStat) {
        fileStat = { file: relFile, errors: 0, rules: {} };
        errorsByFileMap.set(relFile, fileStat);
      }
      fileStat.errors += 1;
      fileStat.rules[entry.code] = (fileStat.rules[entry.code] ?? 0) + 1;
    }
  }

  if (exitCode !== 0) {
    const stderrHint = stderr ? ` | stderr: ${stderr.slice(0, 500)}` : '';
    if (emptyFilenameDiagnostics.length > 0) {
      const sample = emptyFilenameDiagnostics
        .slice(0, 3)
        .map((d) => `[${d.code}] ${d.message}`)
        .join('; ');
      throw new Error(
        `oxlint exited with code ${exitCode} and emitted ${emptyFilenameDiagnostics.length} fatal/fileless diagnostic(s): ${sample}${stderrHint}`,
      );
    }
    if (outOfScopeErrorDiagnostics.length > 0) {
      const sample = outOfScopeErrorDiagnostics
        .slice(0, 3)
        .map((d) => `${d.file} [${d.code}] ${d.message}`)
        .join('; ');
      throw new Error(
        `oxlint exited with code ${exitCode} with ${outOfScopeErrorDiagnostics.length} out-of-scope error diagnostic(s): ${sample}${stderrHint}`,
      );
    }
    if (totalErrors === 0) {
      throw new Error(
        `oxlint exited with code ${exitCode} without any in-scope error diagnostics to explain the non-zero exit${stderrHint}`,
      );
    }
  }

  filtered.sort((a, b) => (
    compareStrings(a.file, b.file)
    || a.line - b.line
    || compareStrings(a.severity, b.severity)
    || compareStrings(a.code, b.code)
    || compareStrings(a.message, b.message)
  ));

  const sortRules = (rules) => {
    const sortedRules = {};
    for (const ruleKey of Object.keys(rules).sort(compareStrings)) {
      sortedRules[ruleKey] = rules[ruleKey];
    }
    return sortedRules;
  };

  const warningsByFile = [...warningsByFileMap.values()]
    .map((stat) => ({
      file: stat.file,
      warnings: stat.warnings,
      rules: sortRules(stat.rules),
    }))
    .sort((a, b) => b.warnings - a.warnings || compareStrings(a.file, b.file));

  const errorsByFile = [...errorsByFileMap.values()]
    .map((stat) => ({
      file: stat.file,
      errors: stat.errors,
      rules: sortRules(stat.rules),
    }))
    .sort((a, b) => b.errors - a.errors || compareStrings(a.file, b.file));

  return {
    totalWarnings,
    totalErrors,
    diagnostics: filtered,
    warningsByFile,
    errorsByFile,
  };
}

function runOxlint(repoRoot, inScopeSet) {
  const { binPath, version } = resolveOxlintBin();
  const existingTargets = [
    ...IN_SCOPE_ROOTS.filter((dir) => existsSync(join(repoRoot, dir))),
    ...IN_SCOPE_FILES.filter((file) => existsSync(join(repoRoot, file))),
  ];
  if (existingTargets.length === 0) {
    return {
      version,
      totalWarnings: 0,
      totalErrors: 0,
      diagnostics: [],
      warningsByFile: [],
      errorsByFile: [],
    };
  }

  const args = [binPath, '--type-aware', '--format', 'json', '-c', '.oxlintrc.json', ...existingTargets];
  let stdout = '';
  let stderr = '';
  let exitCode = 0;
  try {
    stdout = execFileSync(process.execPath, args, {
      cwd: repoRoot,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    exitCode = typeof err?.status === 'number' ? err.status : 1;
    stderr = typeof err?.stderr === 'string' ? err.stderr.trim() : '';
    if (err && typeof err.stdout === 'string' && err.stdout.trim().startsWith('{')) {
      stdout = err.stdout;
    } else {
      throw err;
    }
  }

  const summary = summarizeOxlintOutput(stdout, { repoRoot, inScopeSet, exitCode, stderr });
  return {
    version,
    ...summary,
  };
}

function readGitMetadata(repoRoot) {
  const sanitizedEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (!key.toUpperCase().startsWith('GIT_')) {
      sanitizedEnv[key] = value;
    }
  }
  const tryGit = (args) => {
    try {
      return execFileSync('git', args, {
        cwd: repoRoot,
        env: sanitizedEnv,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      return null;
    }
  };
  return {
    commit: tryGit(['rev-parse', '--short=12', 'HEAD']) ?? 'unknown',
    branch: tryGit(['rev-parse', '--abbrev-ref', 'HEAD']) ?? 'unknown',
  };
}

// --- Full Analysis Orchestrator ---

export function runCodeHealthAnalysis(repoRoot = DEFAULT_ROOT) {
  const inScopeFiles = collectInScopeFiles(repoRoot);
  const inScopeSet = new Set(inScopeFiles);
  const externalFiles = collectExternalConsumerFiles(repoRoot, inScopeSet);
  const testFiles = collectTestFiles(repoRoot);

  const fileContents = new Map();
  for (const rel of [...new Set([...inScopeFiles, ...externalFiles, ...testFiles])]) {
    fileContents.set(rel, readFileSync(join(repoRoot, rel), 'utf8'));
  }

  const workspacePackages = buildWorkspacePackageMap(repoRoot);
  const knownFilesSet = new Set([...inScopeFiles, ...externalFiles]);
  const entrypointFiles = collectEntrypointFiles(repoRoot, workspacePackages, knownFilesSet);

  const graph = analyzeWorkspaceGraph({
    inScopeFiles,
    externalFiles,
    testFiles,
    fileContents,
    workspacePackages,
    entrypointFiles,
  });

  let maxFileSloc = 0;
  let godFilesCount = 0;
  let prodAstStatementsTotal = 0;
  let typeEscapeHatchesTotal = 0;
  let localeDictionaryFilesExcluded = 0;

  const godFiles = [];
  const allFunctions = [];
  const escapeHatchFiles = [];
  const tokenStreams = [];

  for (const file of inScopeFiles) {
    const analysis = analyzeSingleFile(file, fileContents.get(file));
    const isLocaleDict = isLocaleDictionaryFile(file);
    if (isLocaleDict) {
      localeDictionaryFilesExcluded += 1;
    } else {
      if (analysis.sloc > maxFileSloc) maxFileSloc = analysis.sloc;
      if (analysis.sloc > GOD_FILE_SLOC_THRESHOLD) {
        godFilesCount += 1;
        godFiles.push({
          file: analysis.file,
          sloc: analysis.sloc,
          astStatements: analysis.astStatements,
        });
      }
      for (const fn of analysis.functions) {
        allFunctions.push(fn);
      }
      tokenStreams.push({ file: analysis.file, tokens: analysis.tokens });
    }
    prodAstStatementsTotal += analysis.astStatements;
    typeEscapeHatchesTotal += analysis.escapeHatches.total;
    if (analysis.escapeHatches.total > 0) {
      escapeHatchFiles.push({
        file: analysis.file,
        ...analysis.escapeHatches,
      });
    }
  }

  const highComplexityFns = allFunctions
    .filter((fn) => fn.cyclomatic > HIGH_CYCLOMATIC_THRESHOLD || fn.maxNesting > HIGH_NESTING_THRESHOLD)
    .sort((a, b) => (
      b.cyclomatic - a.cyclomatic
      || b.maxNesting - a.maxNesting
      || compareStrings(a.file, b.file)
      || a.line - b.line
    ));

  const oversizedFns = allFunctions
    .filter((fn) => fn.statements > OVERSIZED_FN_STATEMENTS_THRESHOLD)
    .sort((a, b) => (
      b.statements - a.statements
      || compareStrings(a.file, b.file)
      || a.line - b.line
    ));

  godFiles.sort((a, b) => b.sloc - a.sloc || compareStrings(a.file, b.file));
  escapeHatchFiles.sort((a, b) => b.total - a.total || compareStrings(a.file, b.file));

  const duplicates = detectDuplicateBlocks(tokenStreams, DUPLICATE_MIN_TOKENS);
  const oxlint = runOxlint(repoRoot, inScopeSet);
  const git = readGitMetadata(repoRoot);

  const metrics = {
    unused_internal_exports: graph.unusedInternalExports.length,
    unused_source_files: graph.unusedSourceFiles.length,
    duplicate_blocks_count: duplicates.duplicateBlocksCount,
    duplicated_token_ratio_pct: duplicates.duplicatedTokenRatioPct,
    oxlint_hygiene_warnings: oxlint.totalWarnings,
    high_complexity_fns: highComplexityFns.length,
    oversized_fns: oversizedFns.length,
    god_files_count: godFilesCount,
    max_file_sloc: maxFileSloc,
    prod_ast_statements_total: prodAstStatementsTotal,
    type_escape_hatches: typeEscapeHatchesTotal,
  };

  return {
    metadata: {
      generatedAt: new Date().toISOString(),
      commit: git.commit,
      branch: git.branch,
      inScopeFileCount: inScopeFiles.length,
      externalConsumerFileCount: externalFiles.length,
      testFileCount: testFiles.length,
      testOnlyExportsCount: graph.testOnlyExports.length,
      entrypointCount: graph.entrypointCount,
      totalTokens: duplicates.totalTokens,
      duplicatedTokens: duplicates.duplicatedTokens,
      oxlintVersion: oxlint.version,
      oxlintErrorsCount: oxlint.totalErrors,
      localeDictionaryFilesExcluded,
      scopeRoots: IN_SCOPE_ROOTS,
      scopeFiles: IN_SCOPE_FILES,
    },
    metrics,
    hotspots: {
      godFiles: godFiles.slice(0, TOP_HOTSPOTS_LIMIT),
      highComplexityFunctions: highComplexityFns.slice(0, TOP_HOTSPOTS_LIMIT),
      oversizedFunctions: oversizedFns.slice(0, TOP_HOTSPOTS_LIMIT),
      duplicateBlocks: duplicates.blocks.slice(0, TOP_HOTSPOTS_LIMIT),
      unusedInternalExports: graph.unusedInternalExports.slice(0, TOP_HOTSPOTS_LIMIT),
      testOnlyExports: graph.testOnlyExports.slice(0, TOP_HOTSPOTS_LIMIT),
      unusedSourceFiles: graph.unusedSourceFiles.slice(0, TOP_HOTSPOTS_LIMIT),
      typeEscapeHatches: escapeHatchFiles.slice(0, TOP_HOTSPOTS_LIMIT),
      oxlintWarningsByFile: oxlint.warningsByFile.slice(0, TOP_HOTSPOTS_LIMIT),
      oxlintErrorsByFile: oxlint.errorsByFile.slice(0, TOP_HOTSPOTS_LIMIT),
    },
  };
}

// --- Stdout Formatting ---

function formatSummary(report) {
  const lines = [];
  const { metadata, metrics, hotspots } = report;

  lines.push('=== Static Code Health Baseline ===');
  lines.push(`Commit: ${metadata.commit} (${metadata.branch}) | In-scope files: ${metadata.inScopeFileCount} | Tokens: ${metadata.totalTokens} | Test-only exports: ${metadata.testOnlyExportsCount} | Oxlint errors: ${metadata.oxlintErrorsCount}`);
  lines.push('');
  lines.push('Metric                       | Value');
  lines.push('-----------------------------+---------');
  for (const [key, value] of Object.entries(metrics)) {
    lines.push(`${key.padEnd(28)} | ${String(value)}`);
  }

  const printSection = (title, items, formatItem) => {
    lines.push('');
    lines.push(`Top-10 ${title} (${items.length} shown):`);
    if (items.length === 0) {
      lines.push('  (none)');
      return;
    }
    items.forEach((item, idx) => {
      lines.push(`  ${String(idx + 1).padStart(2)}. ${formatItem(item)}`);
    });
  };

  printSection('God Files (> 1,000 SLOC)', hotspots.godFiles, (item) => (
    `${item.file} — ${item.sloc} SLOC (${item.astStatements} statements)`
  ));
  printSection('High-Complexity Functions (CC > 15 or Nesting > 4)', hotspots.highComplexityFunctions, (item) => (
    `${item.file}:${item.line} ${item.name} — CC=${item.cyclomatic}, nesting=${item.maxNesting}, stmts=${item.statements}`
  ));
  printSection('Oversized Functions (> 80 AST Statements)', hotspots.oversizedFunctions, (item) => (
    `${item.file}:${item.line} ${item.name} — ${item.statements} statements (CC=${item.cyclomatic})`
  ));
  printSection('Duplicate Token Blocks (>= 80 tokens)', hotspots.duplicateBlocks, (item) => {
    const locs = item.locations.slice(0, 3).map((l) => `${l.file}:${l.startLine}-${l.endLine}`).join(', ');
    const more = item.locations.length > 3 ? ` (+${item.locations.length - 3} more)` : '';
    return `${item.tokens} tokens x${item.occurrences} — ${locs}${more}`;
  });
  printSection('Unused Internal Exports (excluding test-only)', hotspots.unusedInternalExports, (item) => (
    `${item.file}:${item.line} ${item.symbol} (${item.kind})`
  ));
  printSection('Test-Only Exports (imported by unit tests only)', hotspots.testOnlyExports, (item) => (
    `${item.file}:${item.line} ${item.symbol} (${item.kind})`
  ));
  printSection('Unused Source Files', hotspots.unusedSourceFiles, (item) => item);
  printSection('Type Escape Hatches (any / as any / as unknown as T / @ts-ignore / @ts-expect-error)', hotspots.typeEscapeHatches, (item) => (
    `${item.file} — total=${item.total} (any=${item.explicitAny}, asAny=${item.asAny}, asUnknownCast=${item.asUnknownCast}, tsIgnore=${item.tsIgnore}, tsExpectError=${item.tsExpectError})`
  ));
  printSection('Oxlint Hygiene Warnings by File', hotspots.oxlintWarningsByFile, (item) => (
    `${item.file} — ${item.warnings} warning(s)`
  ));
  printSection('Oxlint Errors by File', hotspots.oxlintErrorsByFile, (item) => (
    `${item.file} — ${item.errors} error(s)`
  ));

  return lines.join('\n');
}

function isDirectCliInvocation() {
  if (!process.argv[1]) return false;
  return resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
}

if (isDirectCliInvocation()) {
  const startedAt = Date.now();
  const report = runCodeHealthAnalysis(DEFAULT_ROOT);
  const artifactsDir = join(DEFAULT_ROOT, 'artifacts');
  mkdirSync(artifactsDir, { recursive: true });
  const outputPath = join(artifactsDir, 'code-health-baseline.json');
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  const elapsedMs = Date.now() - startedAt;
  console.log(formatSummary(report));
  console.log('');
  console.log(`Baseline written to ${toPosixPath(relative(DEFAULT_ROOT, outputPath))} in ${(elapsedMs / 1000).toFixed(2)}s.`);
}
