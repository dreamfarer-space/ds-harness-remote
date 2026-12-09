#!/usr/bin/env node
/**
 * Fork-only utility: syncs open PRs, their touched hot-zone files, and recent
 * open issues from upstream into `.stitch/UPSTREAM_IN_FLIGHT.md` so automated
 * tools (such as Stitch Loop) avoid duplicating in-flight upstream work.
 *
 * Never submit `.stitch/` or fork-only workflows
 * (`.github/workflows/sync-upstream-*.yml`, `.github/workflows/stitch-pr-guardrails.yml`)
 * to the upstream repository.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const UPSTREAM_REPO = process.env.UPSTREAM_REPO ?? 'liguobao/ds-harness-remote';
const API_BASE = 'https://api.github.com';
const MAX_PR_FILES_PAGES = 3; // up to 300 files per PR
const MAX_INLINE_FILES_PER_PR = 15;
const MAX_OPEN_ISSUES = 30;
const FILE_FETCH_CONCURRENCY = 6;

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = process.env.OUTPUT_PATH
  ? resolve(process.env.OUTPUT_PATH)
  : resolve(SCRIPT_DIR, 'UPSTREAM_IN_FLIGHT.md');

const NOISY_FILES = new Set([
  'packages/plugin/dist/index.js',
  'packages/plugin/dist/client.github.js',
  'pnpm-lock.yaml',
]);

const NOISY_EXTENSIONS = /\.(?:png|jpe?g|gif|webp|ico|svg|pdf|ttf|otf|woff2?)$/i;

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ds-harness-remote-fork-upstream-sync',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function parseNextLink(linkHeader) {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(',')) {
    const match = part.match(/<([^>]+)>;\s*rel="next"/);
    if (match) return match[1];
  }
  return null;
}

async function fetchJsonPage(url, headers) {
  const response = await fetch(url, { headers });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`GitHub API ${response.status} for ${url}: ${body.slice(0, 300)}`);
  }
  const data = await response.json();
  return { data, nextUrl: parseNextLink(response.headers.get('link')) };
}

async function fetchAllOpenPrs(headers) {
  const prs = [];
  let url = `${API_BASE}/repos/${UPSTREAM_REPO}/pulls?state=open&sort=created&direction=desc&per_page=100`;
  while (url) {
    const { data, nextUrl } = await fetchJsonPage(url, headers);
    if (!Array.isArray(data)) break;
    prs.push(...data);
    url = nextUrl;
  }
  prs.sort((a, b) => b.number - a.number);
  return prs;
}

async function fetchPrFiles(prNumber, headers) {
  const files = [];
  let url = `${API_BASE}/repos/${UPSTREAM_REPO}/pulls/${prNumber}/files?per_page=100`;
  let page = 0;
  while (url && page < MAX_PR_FILES_PAGES) {
    page += 1;
    const { data, nextUrl } = await fetchJsonPage(url, headers);
    if (!Array.isArray(data)) break;
    for (const file of data) {
      if (typeof file?.filename === 'string') {
        files.push(file.filename);
      }
    }
    url = nextUrl;
  }
  files.sort();
  return files;
}

async function fetchRecentOpenIssues(headers) {
  const issues = [];
  let url = `${API_BASE}/repos/${UPSTREAM_REPO}/issues?state=open&sort=updated&direction=desc&per_page=100`;
  let pages = 0;
  while (url && issues.length < MAX_OPEN_ISSUES && pages < 5) {
    pages += 1;
    const { data, nextUrl } = await fetchJsonPage(url, headers);
    if (!Array.isArray(data)) break;
    for (const item of data) {
      // GitHub's /issues endpoint includes PRs; exclude them.
      if (item?.pull_request) continue;
      issues.push(item);
      if (issues.length >= MAX_OPEN_ISSUES) break;
    }
    url = nextUrl;
  }
  issues.sort((a, b) => b.number - a.number);
  return issues;
}

async function mapConcurrent(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

function isSignalFile(filePath) {
  if (NOISY_FILES.has(filePath)) return false;
  if (NOISY_EXTENSIONS.test(filePath)) return false;
  return true;
}

function isTestOrDocFile(filePath) {
  return (
    filePath.startsWith('docs/') ||
    filePath.endsWith('.md') ||
    filePath.includes('/tests/') ||
    /\.test\.[cm]?[jt]sx?$/.test(filePath)
  );
}

function classifyArea(filePath) {
  const parts = filePath.split('/');
  if (parts[0] === 'packages' && parts.length >= 4 && parts[2] === 'src') {
    return parts.length >= 5 ? `${parts[0]}/${parts[1]}/src/${parts[3]}` : `${parts[0]}/${parts[1]}/src`;
  }
  if (parts[0] === 'apps' && parts.length >= 3) {
    if (parts[1] === 'harmony') return 'apps/harmony';
    return parts.length >= 4 ? `${parts[0]}/${parts[1]}/${parts[2]}` : `${parts[0]}/${parts[1]}`;
  }
  if (parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0] ?? filePath;
}

function sanitizeInline(text) {
  return String(text ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatPrRefs(numbers) {
  return [...numbers].sort((a, b) => b - a).map((n) => `#${n}`).join(', ');
}

function renderMarkdown(prEntries, issues) {
  const hotFiles = new Map(); // path -> Set<prNumber>
  const hotAreas = new Map(); // area -> Set<prNumber>

  for (const entry of prEntries) {
    const signalFiles = entry.files.filter(isSignalFile);
    const codeFiles = signalFiles.filter((f) => !isTestOrDocFile(f));
    const filesForHotZones = codeFiles.length > 0 ? codeFiles : signalFiles;
    for (const file of filesForHotZones) {
      if (!hotFiles.has(file)) hotFiles.set(file, new Set());
      hotFiles.get(file).add(entry.pr.number);

      const area = classifyArea(file);
      if (!hotAreas.has(area)) hotAreas.set(area, new Set());
      hotAreas.get(area).add(entry.pr.number);
    }
  }

  const lines = [
    '# Upstream In-Flight Work (Do-Not-Overlap Registry)',
    '',
    `> Auto-generated fork-only registry from \`${UPSTREAM_REPO}\` by \`.github/workflows/sync-upstream-in-flight.yml\`.`,
    '> **Do NOT submit `.stitch/` or fork-only workflows (`.github/workflows/sync-upstream-*.yml`, `.github/workflows/stitch-pr-guardrails.yml`) upstream.**',
    '',
    '## Instructions for Stitch Loop & Automated Agents',
    '',
    '1. **Read this file and `.stitch/GUARDRAILS.md` before selecting any optimization, bugfix, or refactor target.**',
    '2. **Skip any topic that overlaps with an Active Upstream Open PR below**, even if the issue still exists on `main`.',
    '3. **Avoid editing files listed under Hot-Zone Files** unless the change is strictly orthogonal and addresses a distinct root cause.',
    '4. **Prefer under-served modules** not currently claimed in the Hot-Zone Directories table.',
    '5. **Follow `.stitch/GUARDRAILS.md`** for security/concurrency invariants, required bundle rebuilds, and verification commands before opening a PR.',
    '6. When promoting a change upstream, always branch from clean upstream `main` (never include `.stitch/`).',
    '',
    '## Hot-Zone Directories (Currently Claimed by Open Upstream PRs)',
    '',
  ];

  if (hotAreas.size === 0) {
    lines.push('_No active upstream PR hot zones._', '');
  } else {
    lines.push('| Directory / Area | Open Upstream PRs |');
    lines.push('| --- | --- |');
    for (const [area, prNums] of [...hotAreas.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      lines.push(`| \`${area}\` | ${formatPrRefs(prNums)} |`);
    }
    lines.push('');
  }

  lines.push(`## Active Upstream Open PRs (${prEntries.length})`, '');

  if (prEntries.length === 0) {
    lines.push('_No open PRs._', '');
  } else {
    for (const { pr, files } of prEntries) {
      const title = sanitizeInline(pr.title);
      const author = sanitizeInline(pr.user?.login ?? 'unknown');
      const headRef = sanitizeInline(pr.head?.ref ?? '');
      const labels = (pr.labels ?? [])
        .map((l) => sanitizeInline(l?.name))
        .filter(Boolean)
        .sort();
      const meta = [
        `Author: \`@${author}\``,
        pr.draft ? 'Draft: yes' : null,
        headRef ? `Branch: \`${headRef}\`` : null,
        labels.length > 0 ? `Labels: ${labels.map((l) => `\`${l}\``).join(', ')}` : null,
      ].filter(Boolean);

      lines.push(`### #${pr.number}: ${title}`);
      lines.push(`- ${meta.join(' | ')}`);

      const signalFiles = files.filter(isSignalFile);
      const shownFiles = signalFiles.slice(0, MAX_INLINE_FILES_PER_PR);
      const hiddenCount = signalFiles.length - shownFiles.length;
      if (shownFiles.length > 0) {
        const suffix = hiddenCount > 0 ? `, _(+${hiddenCount} more)_` : '';
        lines.push(`- Touched files: ${shownFiles.map((f) => `\`${f}\``).join(', ')}${suffix}`);
      } else if (files.length > 0) {
        lines.push(`- Touched files: _(${files.length} generated/asset files only)_`);
      }
      lines.push('');
    }
  }

  lines.push(`## Hot-Zone Source Files (${hotFiles.size})`, '');
  if (hotFiles.size === 0) {
    lines.push('_None._', '');
  } else {
    for (const [file, prNums] of [...hotFiles.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      lines.push(`- \`${file}\` (${formatPrRefs(prNums)})`);
    }
    lines.push('');
  }

  lines.push(`## Recent Open Upstream Issues (Top ${issues.length})`, '');
  if (issues.length === 0) {
    lines.push('_No open issues._', '');
  } else {
    for (const issue of issues) {
      const title = sanitizeInline(issue.title);
      const labels = (issue.labels ?? [])
        .map((l) => sanitizeInline(l?.name))
        .filter(Boolean)
        .sort();
      const labelText = labels.length > 0 ? ` [${labels.join(', ')}]` : '';
      lines.push(`- #${issue.number}: ${title}${labelText}`);
    }
    lines.push('');
  }

  return `${lines.join('\n')}`;
}

async function main() {
  const headers = buildHeaders();
  const [prs, issues] = await Promise.all([
    fetchAllOpenPrs(headers),
    fetchRecentOpenIssues(headers),
  ]);

  const prEntries = await mapConcurrent(prs, FILE_FETCH_CONCURRENCY, async (pr) => ({
    pr,
    files: await fetchPrFiles(pr.number, headers),
  }));

  const markdown = renderMarkdown(prEntries, issues);
  await mkdir(dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, markdown, 'utf8');
  console.log(
    `Wrote ${OUTPUT_PATH} (${prEntries.length} open PRs, ${issues.length} recent open issues from ${UPSTREAM_REPO}).`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
