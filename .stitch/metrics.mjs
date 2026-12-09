#!/usr/bin/env node
/**
 * Fork-only deterministic static & contract metric runner for Stitch Loops
 * (`dreamfarer-space/ds-harness-remote`).
 *
 * Eliminates ad-hoc LLM regex/script drift across Loop 2, Loop 4, Loop 5, and Loop 7
 * by computing all static repository metrics via TypeScript AST and live Zod/contract checks.
 * Writes JSON reports to git-ignored `artifacts/stitch-metrics.json` (or `--out <path>`).
 * Never submit `.stitch/` to upstream `liguobao/ds-harness-remote`.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEFAULT_ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));
export const DEFAULT_OUTPUT_REL = 'artifacts/stitch-metrics.json';

export const METRIC_IDS = Object.freeze([
  'protocol-conformance-vectors',
  'client-core-module-test-coverage',
  'app-core-shared-logic-test-coverage',
  'orchestration-backend-parity',
  'default-remote-tools-payload',
  'security-boundary-test-coverage',
  'security-contracts-violation-count',
]);

const METRIC_ID_SET = new Set(METRIC_IDS);

// App-core modules intentionally excluded from Node unit-test coverage denominator per AGENTS.md:
// - Native device-bridge glue (pure logic lives in companion files and is already tested)
// - Pure UI/constant/icon/gesture-threshold helpers (forbidden pure-UI unit tests)
export const APP_CORE_COVERAGE_EXCLUDED_FILES = new Set([
  'packages/app-core/src/services/chat-image-save-native.ts',
  'packages/app-core/src/services/network-route.ts',
  'packages/app-core/src/lib/links.ts',
  'packages/app-core/src/lib/device-display.ts',
  'packages/app-core/src/lib/gesture-swipe-rules.ts',
  'packages/app-core/src/services/rpc-id.ts',
]);

export const BUILTIN_ORCHESTRATION_BACKENDS = Object.freeze([
  'harness',
  'codex',
  'cursor',
  'antigravity',
  'pi',
  'opencode',
  'claude',
  'hermes',
  'kimi',
]);

export const CROSS_BACKEND_SESSION_TOOLS = Object.freeze([
  'remote_list_sessions',
  'remote_read_session',
  'remote_create_session',
  'remote_send_message',
  'remote_interrupt_session',
  'remote_wait_sessions',
  'remote_upload_file',
  'remote_download_file',
]);

const CORE_SECURITY_BOUNDARY_FILES = [
  'packages/plugin/src/plugin-route-bridge.ts',
  'packages/plugin/src/harness-remote-bridge.ts',
  'packages/plugin/src/worktree-route-guard.ts',
  'packages/plugin/src/workspace-path-guard.ts',
  'packages/plugin/src/workspace-bridge.ts',
  'packages/plugin/src/remote-file-upload.ts',
  'packages/plugin/src/plugin-self-update.ts',
  'packages/plugin/src/control-route.ts',
  'packages/plugin/src/dsh-web-host.ts',
  'packages/plugin/src/dsh-web-upstream.ts',
  'packages/plugin/src/loopback-host.ts',
  'packages/plugin/src/terminal-policy.ts',
  'packages/plugin/src/remote-terminal-controller.ts',
  'packages/plugin/src/codex/domain.ts',
  'packages/plugin/src/acp/gateway.ts',
  'packages/plugin/src/acp/method-policy.ts',
  'packages/plugin/src/acp/workspace-tools.ts',
  'apps/browser/src/background.ts',
  'apps/browser/src/server-api.ts',
  'apps/browser/src/ui.ts',
  'apps/server/src/server.ts',
  'apps/server/src/store.ts',
  'apps/server/src/gateway.ts',
  'apps/server/src/config.ts',
  'apps/server/src/logger.ts',
  'apps/server/src/attention-webhook.ts',
];

let cachedTs = null;
function loadTypeScript() {
  if (!cachedTs) {
    cachedTs = createRequire(import.meta.url)('typescript');
  }
  return cachedTs;
}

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

export function toPosixPath(filePath) {
  return String(filePath).replace(/\\/g, '/').replace(/^\.\//, '');
}

export function round1(value) {
  return Math.round(value * 10) / 10;
}

function compareStrings(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function walkFiles(repoRoot, relDir, predicate, out = []) {
  const absDir = join(repoRoot, relDir);
  if (!existsSync(absDir)) return out;
  let st;
  try {
    st = statSync(absDir);
  } catch {
    return out;
  }
  if (!st.isDirectory()) return out;

  const entries = readdirSync(absDir, { withFileTypes: true }).sort((a, b) => compareStrings(a.name, b.name));
  for (const entry of entries) {
    const childRel = relDir ? `${relDir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'generated' || entry.name === 'vendor') {
        continue;
      }
      walkFiles(repoRoot, childRel, predicate, out);
    } else if (entry.isFile()) {
      const norm = toPosixPath(childRel);
      if (predicate(norm)) out.push(norm);
    }
  }
  return out;
}

function scriptKindFromPath(ts, relPath) {
  if (relPath.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (relPath.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

function unwrapExpr(ts, node) {
  let cur = node;
  while (
    ts.isParenthesizedExpression(cur)
    || ts.isAsExpression(cur)
    || ts.isSatisfiesExpression(cur)
    || ts.isNonNullExpression(cur)
  ) {
    cur = cur.expression;
  }
  return cur;
}

function staticString(ts, node) {
  const expr = unwrapExpr(ts, node);
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    return expr.text;
  }
  return null;
}

function resolveRelativeSource(fromRelPath, specifier, knownFilesSet) {
  if (!specifier || !specifier.startsWith('.')) return null;
  const fromDir = dirname(fromRelPath);
  const rawJoined = toPosixPath(join(fromDir === '.' ? '' : fromDir, specifier));
  const clean = rawJoined.replace(/\/+$/, '');
  if (knownFilesSet.has(clean)) return clean;

  const stripped = clean.replace(/\.(?:m?js|cjs|jsx)$/, '');
  const candidates = [
    `${stripped}.ts`,
    `${stripped}.tsx`,
    `${stripped}.js`,
    `${stripped}.mjs`,
    `${stripped}/index.ts`,
    `${stripped}/index.tsx`,
    `${stripped}/index.js`,
  ];
  for (const cand of candidates) {
    if (knownFilesSet.has(cand)) return cand;
  }
  return null;
}

function hasExportKeyword(ts, stmt) {
  return Boolean(stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
}

function hasDefaultKeyword(ts, stmt) {
  return Boolean(stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword));
}

/**
 * Extract runtime-only module facts via TypeScript AST:
 * - declaredRuntimeExports: Set of locally declared value exports (excludes `interface`, `type`, `export type`)
 * - reExports: Array of non-type `export ... from '...'`
 * - runtimeImports: Array of non-type `import` / dynamic `import('...')` specifiers + imported names
 * - mockedSpecifiers: Set of module specifiers passed to `vi.mock(...)` / `vi.doMock(...)`
 * - isPureBarrel: true if file has no local runtime exports and at least one runtime re-export
 */
export function parseRuntimeModuleAst(relPath, sourceText) {
  const ts = loadTypeScript();
  const norm = toPosixPath(relPath);
  const sf = ts.createSourceFile(norm, sourceText, ts.ScriptTarget.Latest, true, scriptKindFromPath(ts, norm));

  const declaredRuntimeExports = new Set();
  const reExports = [];
  const runtimeImports = [];
  const mockedSpecifiers = new Set();
  const localImportBindings = new Map();

  const collectBindings = (bindingName) => {
    if (ts.isIdentifier(bindingName)) {
      declaredRuntimeExports.add(bindingName.text);
    } else if (ts.isObjectBindingPattern(bindingName) || ts.isArrayBindingPattern(bindingName)) {
      for (const el of bindingName.elements) {
        if (ts.isBindingElement(el)) collectBindings(el.name);
      }
    }
  };

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const clause = stmt.importClause;
      if (clause?.isTypeOnly) continue;
      const specifier = stmt.moduleSpecifier.text;
      const names = new Set();
      let namespaceImport = false;
      let sideEffectOnly = false;
      if (!clause) {
        sideEffectOnly = true;
      } else {
        if (clause.name) {
          names.add('default');
          localImportBindings.set(clause.name.text, { specifier, originalName: 'default' });
        }
        if (clause.namedBindings) {
          if (ts.isNamespaceImport(clause.namedBindings)) {
            namespaceImport = true;
          } else if (ts.isNamedImports(clause.namedBindings)) {
            for (const el of clause.namedBindings.elements) {
              if (el.isTypeOnly) continue;
              const originalName = (el.propertyName ?? el.name).text;
              names.add(originalName);
              localImportBindings.set(el.name.text, { specifier, originalName });
            }
          }
        }
      }
      if (sideEffectOnly || namespaceImport || names.size > 0) {
        runtimeImports.push({ specifier, names, namespaceImport, sideEffectOnly });
      }
    } else if (ts.isExportDeclaration(stmt)) {
      if (stmt.isTypeOnly) continue;
      const specifier = stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)
        ? stmt.moduleSpecifier.text
        : null;
      if (specifier) {
        if (!stmt.exportClause) {
          reExports.push({ specifier, star: true, names: null });
        } else if (ts.isNamespaceExport(stmt.exportClause)) {
          reExports.push({ specifier, star: true, starAs: stmt.exportClause.name.text, names: null });
        } else if (ts.isNamedExports(stmt.exportClause)) {
          const names = new Map();
          for (const el of stmt.exportClause.elements) {
            if (el.isTypeOnly) continue;
            names.set(el.name.text, (el.propertyName ?? el.name).text);
          }
          if (names.size > 0) {
            reExports.push({ specifier, star: false, names });
          }
        }
      } else if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
        const forwardedBySpec = new Map();
        for (const el of stmt.exportClause.elements) {
          if (el.isTypeOnly) continue;
          const localName = (el.propertyName ?? el.name).text;
          const exportedName = el.name.text;
          const imported = localImportBindings.get(localName);
          if (imported) {
            let map = forwardedBySpec.get(imported.specifier);
            if (!map) {
              map = new Map();
              forwardedBySpec.set(imported.specifier, map);
            }
            map.set(exportedName, imported.originalName);
          } else {
            declaredRuntimeExports.add(exportedName);
          }
        }
        for (const [fwdSpec, names] of forwardedBySpec.entries()) {
          reExports.push({ specifier: fwdSpec, star: false, names });
        }
      }
    } else if (ts.isExportAssignment(stmt)) {
      declaredRuntimeExports.add('default');
    } else if (hasExportKeyword(ts, stmt)) {
      if (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt)) {
        continue;
      }
      if (hasDefaultKeyword(ts, stmt)) {
        declaredRuntimeExports.add('default');
      } else if (ts.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          collectBindings(decl.name);
        }
      } else if (
        ts.isFunctionDeclaration(stmt)
        || ts.isClassDeclaration(stmt)
        || ts.isEnumDeclaration(stmt)
      ) {
        if (stmt.name && ts.isIdentifier(stmt.name)) {
          declaredRuntimeExports.add(stmt.name.text);
        }
      }
    }
  }

  const scanCalls = (node) => {
    if (ts.isCallExpression(node) && node.arguments.length >= 1) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const spec = staticString(ts, node.arguments[0]);
        if (spec) {
          runtimeImports.push({ specifier: spec, names: new Set(), namespaceImport: true, sideEffectOnly: false });
        }
      } else if (
        ts.isPropertyAccessExpression(node.expression)
        && ts.isIdentifier(node.expression.expression)
        && node.expression.expression.text === 'vi'
        && (node.expression.name.text === 'mock' || node.expression.name.text === 'doMock')
      ) {
        const spec = staticString(ts, node.arguments[0]);
        if (spec) mockedSpecifiers.add(spec);
      }
    }
    ts.forEachChild(node, scanCalls);
  };
  scanCalls(sf);

  const isPureBarrel = declaredRuntimeExports.size === 0 && reExports.length > 0;
  return {
    file: norm,
    declaredRuntimeExports,
    reExports,
    runtimeImports,
    mockedSpecifiers,
    isPureBarrel,
  };
}

// --- Metric 1: protocol-conformance-vectors (Loop 2) ---

export function measureProtocolConformanceVectors(repoRoot = DEFAULT_ROOT) {
  const manifestPath = join(repoRoot, 'fixtures/protocol/v1/manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (!Array.isArray(manifest.suites)) {
    throw new Error('fixtures/protocol/v1/manifest.json missing suites[] array.');
  }

  let manifestCases = 0;
  const suiteBreakdown = [];
  for (const suite of manifest.suites) {
    const suiteRel = toPosixPath(join('fixtures/protocol/v1', suite.path));
    const parsed = JSON.parse(readFileSync(join(repoRoot, suiteRel), 'utf8'));
    if (!Array.isArray(parsed.cases)) {
      throw new Error(`Manifest suite ${suiteRel} missing cases[] array.`);
    }
    manifestCases += parsed.cases.length;
    suiteBreakdown.push({ path: suiteRel, count: parsed.cases.length });
  }

  const standaloneSpecs = [
    {
      path: 'fixtures/protocol/v1/negotiation/secure-message-limit.json',
      countFn: (doc) => (doc && doc.request && doc.accepted ? 1 : 0),
    },
    {
      path: 'fixtures/protocol/v1/workspace/binary-read.json',
      countFn: (doc) => (doc && doc.message && typeof doc.frameHex === 'string' ? 1 : 0),
    },
    {
      path: 'fixtures/crypto/v1/noise-ik.json',
      countFn: (doc) => (Array.isArray(doc?.vectors) ? doc.vectors.length : 0),
    },
    {
      path: 'fixtures/pairing/v1/proof.json',
      countFn: (doc) => (Array.isArray(doc?.vectors) ? doc.vectors.length : 0),
    },
  ];

  let standaloneVectors = 0;
  const standaloneBreakdown = [];
  for (const spec of standaloneSpecs) {
    const abs = join(repoRoot, spec.path);
    if (!existsSync(abs)) {
      throw new Error(`Expected standalone fixture missing: ${spec.path}`);
    }
    const parsed = JSON.parse(readFileSync(abs, 'utf8'));
    const count = spec.countFn(parsed);
    if (count <= 0) {
      throw new Error(`Standalone fixture ${spec.path} yielded 0 vectors.`);
    }
    standaloneVectors += count;
    standaloneBreakdown.push({ path: spec.path, count });
  }

  const total = manifestCases + standaloneVectors;
  return {
    id: 'protocol-conformance-vectors',
    loopId: 'BUvp1sAbzjQ',
    unit: 'vectors',
    value: total,
    details: {
      manifestSuiteCount: suiteBreakdown.length,
      manifestCases,
      standaloneFixtureCount: standaloneBreakdown.length,
      standaloneVectors,
      standaloneBreakdown,
    },
  };
}

// --- Metric 2: client-core-module-test-coverage (Loop 4) ---

export function measureClientCoreModuleTestCoverage(repoRoot = DEFAULT_ROOT) {
  const srcFiles = walkFiles(
    repoRoot,
    'packages/client-core/src',
    (f) => f.endsWith('.ts') && !f.endsWith('.d.ts') && !f.endsWith('.test.ts'),
  );
  const testFiles = walkFiles(
    repoRoot,
    'packages/client-core/tests',
    (f) => f.endsWith('.test.ts') || f.endsWith('.test.tsx'),
  );

  const knownSet = new Set(srcFiles);
  const srcAsts = new Map();
  for (const f of srcFiles) {
    srcAsts.set(f, parseRuntimeModuleAst(f, readFileSync(join(repoRoot, f), 'utf8')));
  }

  // Runtime modules with >= 1 declared runtime export (includes index.ts which defines RemoteClientCore).
  const candidateModules = srcFiles.filter((f) => srcAsts.get(f).declaredRuntimeExports.size > 0);
  const coveredSet = new Set();

  const resolveBarrelExportOrigin = (file, symbolName, visited = new Set()) => {
    if (visited.has(`${file}:${symbolName}`)) return [];
    visited.add(`${file}:${symbolName}`);
    const ast = srcAsts.get(file);
    if (!ast) return [];
    const origins = [];
    if (ast.declaredRuntimeExports.has(symbolName)) {
      origins.push(file);
    }
    for (const reExp of ast.reExports) {
      const target = resolveRelativeSource(file, reExp.specifier, knownSet);
      if (!target) continue;
      if (reExp.star) {
        if (symbolName !== 'default') {
          origins.push(...resolveBarrelExportOrigin(target, symbolName, visited));
        }
      } else if (reExp.names?.has(symbolName)) {
        const orig = reExp.names.get(symbolName);
        origins.push(...resolveBarrelExportOrigin(target, orig, visited));
      }
    }
    return origins;
  };

  for (const testFile of testFiles) {
    const ast = parseRuntimeModuleAst(testFile, readFileSync(join(repoRoot, testFile), 'utf8'));
    const mockedTargets = new Set();
    for (const spec of ast.mockedSpecifiers) {
      const resolved = resolveRelativeSource(testFile, spec, knownSet);
      if (resolved) mockedTargets.add(resolved);
    }

    for (const imp of ast.runtimeImports) {
      const target = resolveRelativeSource(testFile, imp.specifier, knownSet);
      if (!target || mockedTargets.has(target)) continue;
      if (imp.namespaceImport || imp.sideEffectOnly) {
        coveredSet.add(target);
      } else {
        for (const sym of imp.names) {
          const origins = resolveBarrelExportOrigin(target, sym);
          for (const origin of origins) {
            if (!mockedTargets.has(origin)) coveredSet.add(origin);
          }
        }
      }
    }
  }

  const coveredModules = candidateModules.filter((f) => coveredSet.has(f));
  const uncoveredModules = candidateModules.filter((f) => !coveredSet.has(f));
  const pct = candidateModules.length > 0 ? round1((coveredModules.length / candidateModules.length) * 100) : 100;

  return {
    id: 'client-core-module-test-coverage',
    loopId: '3WoMttAT6AI',
    unit: '%',
    value: pct,
    details: {
      covered: coveredModules.length,
      total: candidateModules.length,
      uncoveredModules,
    },
  };
}

// --- Metric 3: app-core-shared-logic-test-coverage (Loop 4) ---

export function measureAppCoreSharedLogicTestCoverage(repoRoot = DEFAULT_ROOT) {
  const allAppCoreSrc = walkFiles(
    repoRoot,
    'packages/app-core/src',
    (f) => /\.(?:ts|tsx)$/.test(f) && !f.endsWith('.d.ts') && !/\.test\.(?:ts|tsx)$/.test(f),
  );
  const targetPrefixes = [
    'packages/app-core/src/services/',
    'packages/app-core/src/state/',
    'packages/app-core/src/lib/',
  ];
  const scopeFiles = allAppCoreSrc.filter((f) => targetPrefixes.some((p) => f.startsWith(p)));
  const testFiles = walkFiles(
    repoRoot,
    'packages/app-core/tests',
    (f) => /\.(?:ts|tsx)$/.test(f) && !f.endsWith('.d.ts'),
  );

  const knownSet = new Set(allAppCoreSrc);
  const srcAsts = new Map();
  for (const f of allAppCoreSrc) {
    srcAsts.set(f, parseRuntimeModuleAst(f, readFileSync(join(repoRoot, f), 'utf8')));
  }

  const candidateModules = scopeFiles.filter((f) => {
    if (APP_CORE_COVERAGE_EXCLUDED_FILES.has(f)) return false;
    const ast = srcAsts.get(f);
    if (!ast) return false;
    // Exclude pure type-only files and pure barrel files from denominator.
    if (ast.declaredRuntimeExports.size === 0) return false;
    return true;
  });

  // Direct-or-barrel unmocked runtime import coverage (follows pure re-export barrels like services/login/index.ts,
  // but does not inflate coverage via unrelated transitive parent dependencies, and excludes vi.mock-only imports).
  const directlyCovered = new Set();
  const transitivelyReachable = new Set();

  const expandBarrelTargets = (file, visited = new Set()) => {
    if (visited.has(file)) return [];
    visited.add(file);
    const ast = srcAsts.get(file);
    if (!ast) return [];
    const results = [file];
    for (const reExp of ast.reExports) {
      const target = resolveRelativeSource(file, reExp.specifier, knownSet);
      if (target) results.push(...expandBarrelTargets(target, visited));
    }
    return results;
  };

  for (const testFile of testFiles) {
    const ast = parseRuntimeModuleAst(testFile, readFileSync(join(repoRoot, testFile), 'utf8'));
    const mockedTargets = new Set();
    for (const spec of ast.mockedSpecifiers) {
      const resolved = resolveRelativeSource(testFile, spec, knownSet);
      if (resolved) mockedTargets.add(resolved);
    }

    const queue = [];
    for (const imp of ast.runtimeImports) {
      const target = resolveRelativeSource(testFile, imp.specifier, knownSet);
      if (!target || mockedTargets.has(target)) continue;
      for (const expanded of expandBarrelTargets(target)) {
        if (!mockedTargets.has(expanded)) {
          directlyCovered.add(expanded);
          queue.push(expanded);
        }
      }
    }

    const visitedInTest = new Set(queue);
    while (queue.length > 0) {
      const cur = queue.shift();
      transitivelyReachable.add(cur);
      const curAst = srcAsts.get(cur);
      if (!curAst) continue;
      for (const imp of curAst.runtimeImports) {
        const next = resolveRelativeSource(cur, imp.specifier, knownSet);
        if (next && !mockedTargets.has(next) && !visitedInTest.has(next)) {
          visitedInTest.add(next);
          queue.push(next);
        }
      }
      for (const reExp of curAst.reExports) {
        const next = resolveRelativeSource(cur, reExp.specifier, knownSet);
        if (next && !mockedTargets.has(next) && !visitedInTest.has(next)) {
          visitedInTest.add(next);
          queue.push(next);
        }
      }
    }
  }

  const coveredDirect = candidateModules.filter((f) => directlyCovered.has(f));
  const uncoveredDirect = candidateModules.filter((f) => !directlyCovered.has(f));
  const reachableCount = candidateModules.filter((f) => transitivelyReachable.has(f)).length;
  const unreachable = candidateModules.filter((f) => !transitivelyReachable.has(f));
  const pct = candidateModules.length > 0 ? round1((coveredDirect.length / candidateModules.length) * 100) : 100;

  return {
    id: 'app-core-shared-logic-test-coverage',
    loopId: '3WoMttAT6AI',
    unit: '%',
    value: pct,
    details: {
      coveredDirectOrBarrel: coveredDirect.length,
      total: candidateModules.length,
      excludedCount: scopeFiles.length - candidateModules.length,
      transitiveReachablePct: candidateModules.length > 0 ? round1((reachableCount / candidateModules.length) * 100) : 100,
      uncoveredDirect,
      unreachable,
    },
  };
}

// --- Metric 4: orchestration-backend-parity (Loop 5) ---

function sampleInputForSessionTool(toolName, backend, repoRoot) {
  const opId = 'metrics_op_id_00000001';
  const baseTarget = { hostId: 'host-1', backend, workspaceId: 'ws-1' };
  const baseSession = { ...baseTarget, sessionId: 'sess-1' };
  switch (toolName) {
    case 'remote_list_sessions':
      return baseTarget;
    case 'remote_read_session':
      return baseSession;
    case 'remote_create_session':
      return { ...baseTarget, operationId: opId };
    case 'remote_send_message':
      return { ...baseSession, operationId: opId, message: 'ping' };
    case 'remote_interrupt_session':
      return { ...baseSession, operationId: opId };
    case 'remote_wait_sessions':
      return { targets: [baseSession] };
    case 'remote_upload_file':
      return { ...baseSession, operationId: opId, localPath: resolve(repoRoot, 'package.json') };
    case 'remote_download_file':
      return { ...baseSession, path: 'a.txt' };
    default:
      throw new Error(`Unexpected session tool: ${toolName}`);
  }
}

export async function measureOrchestrationBackendParity(repoRoot = DEFAULT_ROOT) {
  const { sessionToolInputs } = await importRepoTsModule(repoRoot, 'packages/plugin/src/remote-session-tools.ts');

  let supported = 0;
  const total = BUILTIN_ORCHESTRATION_BACKENDS.length * CROSS_BACKEND_SESSION_TOOLS.length;
  const unsupportedPairs = [];
  const perBackend = {};

  for (const backend of BUILTIN_ORCHESTRATION_BACKENDS) {
    let backendSupported = 0;
    for (const tool of CROSS_BACKEND_SESSION_TOOLS) {
      const schema = sessionToolInputs[tool];
      if (!schema) {
        throw new Error(`Missing schema in sessionToolInputs for ${tool}`);
      }
      const parsed = schema.safeParse(sampleInputForSessionTool(tool, backend, repoRoot));
      if (parsed.success) {
        supported += 1;
        backendSupported += 1;
      } else {
        unsupportedPairs.push(`${backend}:${tool}`);
      }
    }
    if (backend === 'harness' && backendSupported !== CROSS_BACKEND_SESSION_TOOLS.length) {
      throw new Error(
        `Sample inputs failed for harness backend (${backendSupported}/${CROSS_BACKEND_SESSION_TOOLS.length}): `
        + unsupportedPairs.filter((p) => p.startsWith('harness:')).join(', '),
      );
    }
    perBackend[backend] = `${backendSupported}/${CROSS_BACKEND_SESSION_TOOLS.length}`;
  }

  return {
    id: 'orchestration-backend-parity',
    loopId: 'x_-nqUHrtFY',
    unit: '%',
    value: round1((supported / total) * 100),
    details: {
      supported,
      total,
      backends: BUILTIN_ORCHESTRATION_BACKENDS.length,
      tools: CROSS_BACKEND_SESSION_TOOLS.length,
      perBackend,
      unsupportedPairs,
    },
  };
}

// --- Metric 5: default-remote-tools-payload (Loop 5) ---

export async function measureDefaultRemoteToolsPayload(repoRoot = DEFAULT_ROOT) {
  const [{ resolveConfig }, { remoteDiscoveryTools, remoteSessionTools }] = await Promise.all([
    importRepoTsModule(repoRoot, 'packages/plugin/src/config.ts'),
    importRepoTsModule(repoRoot, 'packages/plugin/src/remote-tools.ts'),
  ]);

  const resolved = resolveConfig({}, {});
  const enabledByDefault = resolved.remoteTools?.enabled === true;
  if (!enabledByDefault) {
    throw new Error(
      'Contract violation: remoteTools.enabled must default to true (per packages/plugin/tests/config.test.ts and docs/remote-tools.md).',
    );
  }

  const tools = [
    ...remoteDiscoveryTools(() => undefined),
    ...remoteSessionTools(() => undefined),
  ];
  const projected = tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  }));
  const serialized = JSON.stringify(projected);
  const bytes = Buffer.byteLength(serialized, 'utf8');

  return {
    id: 'default-remote-tools-payload',
    loopId: 'x_-nqUHrtFY',
    unit: 'bytes',
    value: bytes,
    details: {
      enabledByDefault,
      toolCount: projected.length,
      charCount: serialized.length,
    },
  };
}

// --- Metric 6: security-boundary-test-coverage (Loop 7) ---

export function extractContractAllowlistFiles(repoRoot = DEFAULT_ROOT) {
  const ts = loadTypeScript();
  const rel = 'scripts/check-repository-contracts.mjs';
  const source = readFileSync(join(repoRoot, rel), 'utf8');
  const sf = ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const targetNames = new Set([
    'ALLOWED_PLUGIN_FS_WRITE_FILES',
    'ALLOWED_PLUGIN_LISTEN_FILES',
    'ALLOWED_PLUGIN_CHILD_PROCESS_FILES',
  ]);
  const files = new Set();

  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node)
      && ts.isIdentifier(node.name)
      && targetNames.has(node.name.text)
      && node.initializer
    ) {
      const scanStrings = (n) => {
        if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
          const norm = toPosixPath(n.text);
          if (norm.startsWith('packages/') || norm.startsWith('apps/')) {
            files.add(norm);
          }
        }
        ts.forEachChild(n, scanStrings);
      };
      scanStrings(node.initializer);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return [...files].sort(compareStrings);
}

export function measureSecurityBoundaryTestCoverage(repoRoot = DEFAULT_ROOT) {
  const allowlisted = extractContractAllowlistFiles(repoRoot);
  const targets = [...new Set([...allowlisted, ...CORE_SECURITY_BOUNDARY_FILES])]
    .filter((f) => existsSync(join(repoRoot, f)))
    .sort(compareStrings);

  const prodFiles = [
    ...walkFiles(repoRoot, 'packages/plugin/src', (f) => /\.(?:ts|tsx)$/.test(f) && !f.endsWith('.d.ts')),
    ...walkFiles(repoRoot, 'apps/server/src', (f) => /\.(?:ts|tsx)$/.test(f) && !f.endsWith('.d.ts')),
    ...walkFiles(repoRoot, 'apps/browser/src', (f) => /\.(?:ts|tsx)$/.test(f) && !f.endsWith('.d.ts')),
  ];
  const testFiles = [
    ...walkFiles(repoRoot, 'packages/plugin/tests', (f) => /\.(?:ts|tsx)$/.test(f) && !f.endsWith('.d.ts')),
    ...walkFiles(repoRoot, 'apps/server/tests', (f) => /\.(?:ts|tsx)$/.test(f) && !f.endsWith('.d.ts')),
    ...walkFiles(repoRoot, 'apps/browser/tests', (f) => /\.(?:ts|tsx)$/.test(f) && !f.endsWith('.d.ts')),
  ];

  const knownSet = new Set(prodFiles);
  const srcAsts = new Map();
  for (const f of prodFiles) {
    srcAsts.set(f, parseRuntimeModuleAst(f, readFileSync(join(repoRoot, f), 'utf8')));
  }

  const reachable = new Set();
  for (const testFile of testFiles) {
    const ast = parseRuntimeModuleAst(testFile, readFileSync(join(repoRoot, testFile), 'utf8'));
    const mocked = new Set();
    for (const spec of ast.mockedSpecifiers) {
      const resolved = resolveRelativeSource(testFile, spec, knownSet);
      if (resolved) mocked.add(resolved);
    }

    const queue = [];
    for (const imp of ast.runtimeImports) {
      const resolved = resolveRelativeSource(testFile, imp.specifier, knownSet);
      if (resolved && !mocked.has(resolved)) queue.push(resolved);
    }
    const seen = new Set(queue);
    while (queue.length > 0) {
      const cur = queue.shift();
      reachable.add(cur);
      const curAst = srcAsts.get(cur);
      if (!curAst) continue;
      for (const imp of curAst.runtimeImports) {
        const next = resolveRelativeSource(cur, imp.specifier, knownSet);
        if (next && !mocked.has(next) && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
      for (const reExp of curAst.reExports) {
        const next = resolveRelativeSource(cur, reExp.specifier, knownSet);
        if (next && !mocked.has(next) && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
  }

  const covered = targets.filter((f) => reachable.has(f));
  const uncovered = targets.filter((f) => !reachable.has(f));
  const pct = targets.length > 0 ? round1((covered.length / targets.length) * 100) : 100;

  return {
    id: 'security-boundary-test-coverage',
    loopId: 'VsKTnKfr14A',
    unit: '%',
    value: pct,
    details: {
      covered: covered.length,
      total: targets.length,
      allowlistedCount: allowlisted.length,
      uncovered,
    },
  };
}

// --- Metric 7: security-contracts-violation-count (Loop 7) ---

function resolveOxlintBin() {
  const req = createRequire(import.meta.url);
  const pkgPath = req.resolve('oxlint/package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const binEntry = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.oxlint;
  if (!binEntry) throw new Error('Could not resolve oxlint binary entry');
  return resolve(dirname(pkgPath), binEntry);
}

export function measureSecurityContractsViolations(repoRoot = DEFAULT_ROOT) {
  let contractErrors = 0;
  let contractDetail = 'passed';
  try {
    execFileSync(process.execPath, [join(repoRoot, 'scripts/check-repository-contracts.mjs')], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    const out = `${err?.stdout ?? ''}\n${err?.stderr ?? ''}`.trim();
    const lines = out.split(/\r?\n/).filter((l) => l.trim().startsWith('- ') || l.includes('FAIL'));
    contractErrors = Math.max(1, lines.length);
    contractDetail = out.slice(0, 500);
  }

  let oxlintErrors = 0;
  const binPath = resolveOxlintBin();
  let stdout = '';
  let exitCode = 0;
  try {
    stdout = execFileSync(
      process.execPath,
      [binPath, '--type-aware', '--format', 'json', '-c', '.oxlintrc.json', 'packages', 'apps', 'scripts'],
      {
        cwd: repoRoot,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
  } catch (err) {
    exitCode = typeof err?.status === 'number' ? err.status : 1;
    if (err && typeof err.stdout === 'string' && err.stdout.trim().startsWith('{')) {
      stdout = err.stdout;
    } else {
      throw err;
    }
  }

  const parsed = JSON.parse(stdout);
  const diags = Array.isArray(parsed?.diagnostics) ? parsed.diagnostics : [];
  for (const d of diags) {
    if (String(d?.severity ?? '').toLowerCase() === 'error') {
      oxlintErrors += 1;
    }
  }
  if (exitCode !== 0 && oxlintErrors === 0) {
    throw new Error(`oxlint exited with code ${exitCode} without error diagnostics.`);
  }

  return {
    id: 'security-contracts-violation-count',
    loopId: 'VsKTnKfr14A',
    unit: 'violations',
    value: contractErrors + oxlintErrors,
    details: {
      contractErrors,
      contractDetail,
      oxlintErrors,
    },
  };
}

// --- Orchestrator & CLI ---

const METRIC_RUNNERS = {
  'protocol-conformance-vectors': measureProtocolConformanceVectors,
  'client-core-module-test-coverage': measureClientCoreModuleTestCoverage,
  'app-core-shared-logic-test-coverage': measureAppCoreSharedLogicTestCoverage,
  'orchestration-backend-parity': measureOrchestrationBackendParity,
  'default-remote-tools-payload': measureDefaultRemoteToolsPayload,
  'security-boundary-test-coverage': measureSecurityBoundaryTestCoverage,
  'security-contracts-violation-count': measureSecurityContractsViolations,
};

function readGitMetadata(repoRoot) {
  const tryGit = (args) => {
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
    commit: tryGit(['rev-parse', '--short=12', 'HEAD']),
    branch: tryGit(['rev-parse', '--abbrev-ref', 'HEAD']),
  };
}

export async function runDeterministicMetrics({ repoRoot = DEFAULT_ROOT, only = null } = {}) {
  let selected = [...METRIC_IDS];
  if (Array.isArray(only) && only.length > 0) {
    const unknown = only.filter((id) => !METRIC_ID_SET.has(id));
    if (unknown.length > 0) {
      throw new Error(`Unknown metric ID(s): ${unknown.join(', ')}. Valid IDs: ${METRIC_IDS.join(', ')}`);
    }
    const set = new Set(only);
    selected = METRIC_IDS.filter((id) => set.has(id));
  }

  const metrics = {};
  for (const id of selected) {
    metrics[id] = await METRIC_RUNNERS[id](repoRoot);
  }

  const git = readGitMetadata(repoRoot);
  return {
    metadata: {
      commit: git.commit,
      branch: git.branch,
      nodeVersion: process.version,
      generatedAt: new Date().toISOString(),
    },
    metrics,
  };
}

export function parseCliArgs(argv) {
  const options = {
    out: DEFAULT_OUTPUT_REL,
    only: null,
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
    } else if (arg === '--only') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) throw new Error('Missing value for --only');
      options.only = next.split(',').map((s) => s.trim()).filter(Boolean);
      i += 1;
    } else if (arg.startsWith('--only=')) {
      options.only = arg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

export function formatSummaryTable(report) {
  const { metadata, metrics } = report;
  const lines = [];
  lines.push('=== Deterministic Stitch Repository Metrics ===');
  lines.push(`Commit: ${metadata.commit} (${metadata.branch}) | Node: ${metadata.nodeVersion}`);
  lines.push('');
  lines.push(`${'Metric'.padEnd(38)} | ${'Loop'.padEnd(11)} | ${'Value'.padStart(10)} | Unit`);
  lines.push(`${'-'.repeat(38)}-+-${'-'.repeat(11)}-+-${'-'.repeat(10)}-+----------`);
  for (const m of Object.values(metrics)) {
    lines.push(
      `${m.id.padEnd(38)} | ${m.loopId.padEnd(11)} | ${String(m.value).padStart(10)} | ${m.unit}`,
    );
  }
  return lines.join('\n');
}

function isDirectCliInvocation() {
  if (!process.argv[1]) return false;
  return resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
}

if (isDirectCliInvocation()) {
  const options = parseCliArgs(process.argv.slice(2));
  if (options.help) {
    console.log([
      'Usage: node .stitch/metrics.mjs [--only id1,id2] [--out artifacts/stitch-metrics.json] [--json]',
      '',
      `Available metric IDs: ${METRIC_IDS.join(', ')}`,
    ].join('\n'));
    process.exit(0);
  }

  const report = await runDeterministicMetrics({
    repoRoot: DEFAULT_ROOT,
    only: options.only,
  });

  const outputPath = resolve(DEFAULT_ROOT, options.out);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatSummaryTable(report));
    console.log('');
    console.log(`Report written to ${toPosixPath(relative(DEFAULT_ROOT, outputPath))}.`);
  }
}
