#!/usr/bin/env node
/**
 * Fork-only utility: merges upstream `main` into fork `main` while preserving
 * `.stitch/` and fork-only workflows, checks manifest contracts, refreshes
 * `.stitch/UPSTREAM_IN_FLIGHT.md`, and deduplicates reminder issues when
 * `.github/workflows/` changes need a `workflow`-scoped PAT or manual merge.
 *
 * Never submit `.stitch/` or `.github/workflows/sync-upstream-main.yml`
 * to the upstream repository.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const WORKFLOW_ISSUE_TITLE =
  '[Fork Sync] Upstream main updates .github/workflows/ (action required)';
export const CONFLICT_ISSUE_TITLE =
  '[Fork Sync] Merge conflict while syncing upstream main';
export const CONTRACTS_ISSUE_TITLE =
  '[Fork Sync] Repository contract check failed after upstream merge';

const MANAGED_ISSUE_TITLES = [
  WORKFLOW_ISSUE_TITLE,
  CONFLICT_ISSUE_TITLE,
  CONTRACTS_ISSUE_TITLE,
];

function runGit(repoDir, args) {
  return execFileSync('git', ['-C', repoDir, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function tryGit(repoDir, args) {
  try {
    return { ok: true, stdout: runGit(repoDir, args) };
  } catch (error) {
    return {
      ok: false,
      stdout: error?.stdout ? String(error.stdout).trim() : '',
      stderr: error?.stderr ? String(error.stderr).trim() : String(error?.message ?? error),
    };
  }
}

function runNode(repoDir, scriptArgs, env = process.env) {
  return execFileSync(process.execPath, scriptArgs, {
    cwd: repoDir,
    env,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function buildGithubHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'User-Agent': 'ds-harness-remote-fork-main-sync',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
}

export function createGitHubIssueClient(repo, token) {
  if (!repo || !token) return null;
  const apiRoot = `https://api.github.com/repos/${repo}`;
  const headers = buildGithubHeaders(token);

  async function api(path, init = {}) {
    const res = await fetch(`${apiRoot}${path}`, { ...init, headers });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`GitHub API ${res.status} for ${path}: ${text.slice(0, 300)}`);
    }
    return res.json();
  }

  return {
    async listOpenManagedIssues() {
      const issues = await api('/issues?state=open&per_page=100');
      return issues.filter((issue) => !issue.pull_request && MANAGED_ISSUE_TITLES.includes(issue.title));
    },
    async ensureOpen(title, marker, body) {
      const open = await this.listOpenManagedIssues();
      const existing = open.find((issue) => issue.title === title);
      if (!existing) {
        await api('/issues', {
          method: 'POST',
          body: JSON.stringify({ title, body: `${body}\n\n<!-- sync-marker:${marker} -->` }),
        });
        return;
      }
      if (String(existing.body ?? '').includes(`<!-- sync-marker:${marker} -->`)) {
        return;
      }
      await api(`/issues/${existing.number}`, {
        method: 'PATCH',
        body: JSON.stringify({ body: `${body}\n\n<!-- sync-marker:${marker} -->` }),
      });
    },
    async closeManaged(comment) {
      const open = await this.listOpenManagedIssues();
      for (const issue of open) {
        await api(`/issues/${issue.number}/comments`, {
          method: 'POST',
          body: JSON.stringify({ body: comment }),
        });
        await api(`/issues/${issue.number}`, {
          method: 'PATCH',
          body: JSON.stringify({ state: 'closed' }),
        });
      }
    },
  };
}

function writeSummary(lines) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  appendFileSync(summaryPath, `${lines.join('\n')}\n`, 'utf8');
}

export async function syncUpstreamMain(options = {}) {
  const repoDir = resolve(options.repoDir ?? process.env.REPO_DIR ?? process.cwd());
  const upstreamRepo = options.upstreamRepo ?? process.env.UPSTREAM_REPO ?? 'liguobao/ds-harness-remote';
  const upstreamUrl = options.upstreamUrl ?? process.env.UPSTREAM_URL ?? `https://github.com/${upstreamRepo}.git`;
  const upstreamBranch = options.upstreamBranch ?? process.env.UPSTREAM_BRANCH ?? 'main';
  const forkBranch = options.forkBranch ?? process.env.FORK_BRANCH ?? 'main';
  const usingPat = options.usingPat ?? process.env.USING_PAT === 'true';
  const dryRun = options.dryRun ?? process.env.DRY_RUN === '1';
  const refreshInFlight = options.refreshInFlight ?? process.env.SKIP_IN_FLIGHT !== '1';
  const issueClient = options.issueClient !== undefined
    ? options.issueClient
    : dryRun
      ? null
      : createGitHubIssueClient(
          options.forkRepo ?? process.env.FORK_REPO ?? process.env.GITHUB_REPOSITORY,
          options.githubToken ?? process.env.GITHUB_TOKEN,
        );

  runGit(repoDir, ['fetch', upstreamUrl, `refs/heads/${upstreamBranch}`]);
  const upstreamSha = runGit(repoDir, ['rev-parse', 'FETCH_HEAD']);
  const shortSha = upstreamSha.slice(0, 8);
  const beforeSha = runGit(repoDir, ['rev-parse', 'HEAD']);

  const ancestorCheck = tryGit(repoDir, ['merge-base', '--is-ancestor', upstreamSha, 'HEAD']);
  if (ancestorCheck.ok) {
    await issueClient?.closeManaged(`Resolved: fork \`${forkBranch}\` already includes upstream \`${shortSha}\`.`).catch(() => {});
    writeSummary([`Fork \`${forkBranch}\` is already up to date with \`${upstreamRepo}:${upstreamBranch}\` (\`${shortSha}\`).`]);
    return { status: 'up-to-date', upstreamSha, headSha: beforeSha };
  }

  const mergeBase = runGit(repoDir, ['merge-base', 'HEAD', upstreamSha]);
  const changedFilesOutput = runGit(repoDir, ['diff', '--name-only', `${mergeBase}..${upstreamSha}`]);
  const changedFiles = changedFilesOutput ? changedFilesOutput.split(/\r?\n/).filter(Boolean) : [];
  const workflowFiles = changedFiles.filter((file) => file.startsWith('.github/workflows/'));

  if (workflowFiles.length > 0 && !usingPat) {
    const fileList = workflowFiles.map((file) => `- \`${file}\``).join('\n');
    const body = [
      `Upstream \`${upstreamRepo}:${upstreamBranch}\` (\`${shortSha}\`) modifies GitHub workflow files, so \`GITHUB_TOKEN\` cannot push the merge automatically:`,
      '',
      fileList,
      '',
      'To resume automated sync, either:',
      '1. Add a PAT with `repo` + `workflow` (or fine-grained `Contents: Read and write` + `Workflows: Read and write`) as repository secret `UPSTREAM_SYNC_TOKEN`, or',
      '2. Merge locally once:',
      '```bash',
      `git fetch upstream ${upstreamBranch}`,
      `git merge upstream/${upstreamBranch}`,
      `git push fork ${forkBranch}`,
      '```',
    ].join('\n');
    await issueClient?.ensureOpen(WORKFLOW_ISSUE_TITLE, upstreamSha, body).catch((err) => {
      console.warn(`Warning: could not open reminder issue: ${err.message}`);
    });
    writeSummary([
      `Skipped push: upstream \`${shortSha}\` updates \`.github/workflows/\` without \`UPSTREAM_SYNC_TOKEN\`.`,
      ...workflowFiles.map((file) => `- \`${file}\``),
    ]);
    return { status: 'workflow-permission-required', upstreamSha, workflowFiles };
  }

  runGit(repoDir, ['config', 'user.name', 'github-actions[bot]']);
  runGit(repoDir, ['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);

  const mergeResult = tryGit(repoDir, [
    'merge',
    '--no-edit',
    '-m',
    `chore(fork): sync upstream ${upstreamBranch} (${shortSha}) [skip ci]`,
    upstreamSha,
  ]);
  if (!mergeResult.ok) {
    const conflictsOutput = tryGit(repoDir, ['diff', '--name-only', '--diff-filter=U']).stdout;
    const conflicts = conflictsOutput ? conflictsOutput.split(/\r?\n/).filter(Boolean) : [];
    tryGit(repoDir, ['merge', '--abort']);
    const body = [
      `Automatic merge from \`${upstreamRepo}:${upstreamBranch}\` (\`${shortSha}\`) failed due to conflicts:`,
      '',
      ...(conflicts.length > 0 ? conflicts.map((file) => `- \`${file}\``) : ['- (conflict list unavailable; inspect git status)']),
    ].join('\n');
    await issueClient?.ensureOpen(CONFLICT_ISSUE_TITLE, upstreamSha, body).catch(() => {});
    throw new Error(`Merge conflict syncing upstream ${shortSha}: ${conflicts.join(', ') || mergeResult.stderr}`);
  }

  const contractsScript = join(repoDir, 'scripts', 'check-repository-contracts.mjs');
  if (existsSync(contractsScript)) {
    try {
      runNode(repoDir, [contractsScript, '--manifests-only']);
    } catch (error) {
      runGit(repoDir, ['reset', '--hard', beforeSha]);
      const details = error?.stderr ? String(error.stderr).trim() : String(error?.message ?? error);
      await issueClient?.ensureOpen(
        CONTRACTS_ISSUE_TITLE,
        upstreamSha,
        `Merged \`${upstreamRepo}:${upstreamBranch}\` (\`${shortSha}\`), but \`check-repository-contracts.mjs --manifests-only\` failed:\n\n\`\`\`\n${details.slice(0, 2000)}\n\`\`\``,
      ).catch(() => {});
      throw error;
    }
  }

  const inFlightScript = join(repoDir, '.stitch', 'sync-upstream-in-flight.mjs');
  let refreshedRegistry = false;
  if (refreshInFlight && existsSync(inFlightScript)) {
    try {
      runNode(repoDir, [inFlightScript], { ...process.env, UPSTREAM_REPO: upstreamRepo });
      const dirty = runGit(repoDir, ['status', '--porcelain', '--', '.stitch/UPSTREAM_IN_FLIGHT.md']);
      if (dirty) {
        runGit(repoDir, ['add', '.stitch/UPSTREAM_IN_FLIGHT.md']);
        runGit(repoDir, ['commit', '-m', 'chore(stitch): refresh upstream in-flight PR registry [skip ci]']);
        refreshedRegistry = true;
      }
    } catch (error) {
      console.warn(`Warning: failed to refresh .stitch/UPSTREAM_IN_FLIGHT.md: ${error?.message ?? error}`);
    }
  }

  const headSha = runGit(repoDir, ['rev-parse', 'HEAD']);
  if (!dryRun) {
    runGit(repoDir, ['push', 'origin', `HEAD:refs/heads/${forkBranch}`]);
    await issueClient?.closeManaged(`Resolved by sync commit \`${headSha.slice(0, 8)}\` (upstream \`${shortSha}\`).`).catch(() => {});
  }

  writeSummary([
    `Synced \`${upstreamRepo}:${upstreamBranch}\` (\`${shortSha}\`) into \`${forkBranch}\` (\`${headSha.slice(0, 8)}\`).`,
    ...(refreshedRegistry ? ['- Refreshed `.stitch/UPSTREAM_IN_FLIGHT.md`.'] : []),
  ]);

  return { status: 'synced', upstreamSha, headSha, refreshedRegistry };
}

async function main() {
  const result = await syncUpstreamMain();
  console.log(JSON.stringify(result));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
