import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  CONFLICT_ISSUE_TITLE,
  WORKFLOW_ISSUE_TITLE,
  syncUpstreamMain,
} from './sync-upstream-main.mjs';

function git(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function initRepo(dir) {
  git(dir, ['init', '-b', 'main']);
  git(dir, ['config', 'user.name', 'Test']);
  git(dir, ['config', 'user.email', 'test@example.com']);
  git(dir, ['config', 'core.autocrlf', 'false']);
}

function setupFixture() {
  const root = mkdtempSync(join(tmpdir(), 'dsh-sync-upstream-'));
  const upstreamBare = join(root, 'upstream.git');
  const upstreamWork = join(root, 'upstream-work');
  const forkBare = join(root, 'fork.git');
  const forkWork = join(root, 'fork-work');

  mkdirSync(upstreamBare);
  git(upstreamBare, ['init', '--bare', '-b', 'main']);
  mkdirSync(upstreamWork);
  initRepo(upstreamWork);
  writeFileSync(join(upstreamWork, 'README.md'), 'upstream v1\n');
  mkdirSync(join(upstreamWork, '.github', 'workflows'), { recursive: true });
  writeFileSync(join(upstreamWork, '.github', 'workflows', 'ci.yml'), 'name: CI\n');
  git(upstreamWork, ['add', '.']);
  git(upstreamWork, ['commit', '-m', 'initial upstream']);
  git(upstreamWork, ['remote', 'add', 'origin', upstreamBare]);
  git(upstreamWork, ['push', 'origin', 'main']);

  git(root, ['clone', '--bare', upstreamBare, forkBare]);
  git(root, ['clone', '-c', 'core.autocrlf=false', forkBare, forkWork]);
  git(forkWork, ['config', 'user.name', 'Test']);
  git(forkWork, ['config', 'user.email', 'test@example.com']);
  git(forkWork, ['config', 'core.autocrlf', 'false']);
  mkdirSync(join(forkWork, '.stitch'), { recursive: true });
  writeFileSync(join(forkWork, '.stitch', 'UPSTREAM_IN_FLIGHT.md'), '# In-flight\n');
  writeFileSync(join(forkWork, '.github', 'workflows', 'sync-upstream-main.yml'), 'name: Sync\n');
  git(forkWork, ['add', '.']);
  git(forkWork, ['commit', '-m', 'fork stitch setup']);
  git(forkWork, ['push', 'origin', 'main']);

  return {
    root,
    upstreamBare,
    upstreamWork,
    forkBare,
    forkWork,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

function createFakeIssueClient() {
  const opened = [];
  const closed = [];
  return {
    opened,
    closed,
    async ensureOpen(title, marker, body) {
      opened.push({ title, marker, body });
    },
    async closeManaged(comment) {
      closed.push(comment);
    },
  };
}

test('merges upstream changes into fork main while preserving .stitch and workflow files', async () => {
  const fx = setupFixture();
  try {
    writeFileSync(join(fx.upstreamWork, 'README.md'), 'upstream v2\n');
    writeFileSync(join(fx.upstreamWork, 'feature.txt'), 'new upstream feature\n');
    git(fx.upstreamWork, ['add', '.']);
    git(fx.upstreamWork, ['commit', '-m', 'upstream feature']);
    git(fx.upstreamWork, ['push', 'origin', 'main']);

    const issues = createFakeIssueClient();
    const res = await syncUpstreamMain({
      repoDir: fx.forkWork,
      upstreamUrl: fx.upstreamBare,
      upstreamRepo: 'liguobao/ds-harness-remote',
      forkRepo: 'dreamfarer-space/ds-harness-remote',
      usingPat: false,
      refreshInFlight: false,
      issueClient: issues,
    });

    assert.equal(res.status, 'synced');
    assert.equal(readFileSync(join(fx.forkWork, 'README.md'), 'utf8'), 'upstream v2\n');
    assert.equal(readFileSync(join(fx.forkWork, 'feature.txt'), 'utf8'), 'new upstream feature\n');
    assert.equal(readFileSync(join(fx.forkWork, '.stitch', 'UPSTREAM_IN_FLIGHT.md'), 'utf8'), '# In-flight\n');
    assert.equal(readFileSync(join(fx.forkWork, '.github', 'workflows', 'sync-upstream-main.yml'), 'utf8'), 'name: Sync\n');
    assert.equal(issues.opened.length, 0);
    assert.equal(issues.closed.length, 1);

    const second = await syncUpstreamMain({
      repoDir: fx.forkWork,
      upstreamUrl: fx.upstreamBare,
      upstreamRepo: 'liguobao/ds-harness-remote',
      forkRepo: 'dreamfarer-space/ds-harness-remote',
      usingPat: false,
      refreshInFlight: false,
      issueClient: issues,
    });
    assert.equal(second.status, 'up-to-date');
  } finally {
    fx.cleanup();
  }
});

test('stops cleanly with reminder issue when upstream changes .github/workflows without PAT, and merges when PAT is set', async () => {
  const fx = setupFixture();
  try {
    writeFileSync(join(fx.upstreamWork, '.github', 'workflows', 'ci.yml'), 'name: CI v2\n');
    git(fx.upstreamWork, ['add', '.']);
    git(fx.upstreamWork, ['commit', '-m', 'update ci workflow']);
    git(fx.upstreamWork, ['push', 'origin', 'main']);

    const issues = createFakeIssueClient();
    const blocked = await syncUpstreamMain({
      repoDir: fx.forkWork,
      upstreamUrl: fx.upstreamBare,
      usingPat: false,
      refreshInFlight: false,
      issueClient: issues,
    });

    assert.equal(blocked.status, 'workflow-permission-required');
    assert.deepEqual(blocked.workflowFiles, ['.github/workflows/ci.yml']);
    assert.equal(issues.opened.length, 1);
    assert.equal(issues.opened[0].title, WORKFLOW_ISSUE_TITLE);
    assert.equal(readFileSync(join(fx.forkWork, '.github', 'workflows', 'ci.yml'), 'utf8'), 'name: CI\n');

    const allowed = await syncUpstreamMain({
      repoDir: fx.forkWork,
      upstreamUrl: fx.upstreamBare,
      usingPat: true,
      refreshInFlight: false,
      issueClient: issues,
    });
    assert.equal(allowed.status, 'synced');
    assert.equal(readFileSync(join(fx.forkWork, '.github', 'workflows', 'ci.yml'), 'utf8'), 'name: CI v2\n');
    assert.equal(issues.closed.length, 1);
  } finally {
    fx.cleanup();
  }
});

test('aborts cleanly and reports conflict issue when fork diverges on an upstream file', async () => {
  const fx = setupFixture();
  try {
    writeFileSync(join(fx.forkWork, 'README.md'), 'fork edit\n');
    git(fx.forkWork, ['add', 'README.md']);
    git(fx.forkWork, ['commit', '-m', 'fork conflicting edit']);

    writeFileSync(join(fx.upstreamWork, 'README.md'), 'upstream edit\n');
    git(fx.upstreamWork, ['add', 'README.md']);
    git(fx.upstreamWork, ['commit', '-m', 'upstream conflicting edit']);
    git(fx.upstreamWork, ['push', 'origin', 'main']);

    const issues = createFakeIssueClient();
    await assert.rejects(() =>
      syncUpstreamMain({
        repoDir: fx.forkWork,
        upstreamUrl: fx.upstreamBare,
        usingPat: false,
        refreshInFlight: false,
        issueClient: issues,
      }),
    /Merge conflict/);

    assert.equal(issues.opened.length, 1);
    assert.equal(issues.opened[0].title, CONFLICT_ISSUE_TITLE);
    assert.equal(git(fx.forkWork, ['status', '--porcelain']), '');
  } finally {
    fx.cleanup();
  }
});
