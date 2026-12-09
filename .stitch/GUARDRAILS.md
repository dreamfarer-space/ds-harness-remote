# Stitch Loop & Automated Agent Guardrails (Fork-Only)

> Fork-only engineering checklist for `dreamfarer-space/ds-harness-remote`.
> **Never submit `.stitch/`, `.github/ISSUE_TEMPLATE/00-bot-task.yml`, or fork-only workflows (`.github/workflows/sync-upstream-*.yml`, `.github/workflows/stitch-pr-guardrails.yml`) to upstream `liguobao/ds-harness-remote`.**

## 1. Before Selecting a Target

1. Read `.stitch/UPSTREAM_IN_FLIGHT.md` first — **always check the complete `## Hot-Zone Source Files` section at the bottom** (individual PR bullets truncate after 15 files).
   - Skip any topic that overlaps an **Active Upstream Open PR**, even if the bug still exists on `main`.
   - Avoid editing **Hot-Zone Source Files** unless the fix is strictly orthogonal with an independent root cause.
2. Read `AGENTS.md` (plus `packages/app-core/AGENTS.md` when touching mobile shared code) and the authoritative spec for the area you touch before designing changes:
   - Wire protocol & auth: `docs/protocol.md`, `docs/end-to-end-encryption.md`, `packages/protocol/src/`, `fixtures/`
   - Plugin & Host boundaries: `docs/design/plugin/functional-design.md`, `docs/plugin-integration.md`, `docs/device-pairing-v1.md`, `docs/design/dsh-web-lan.md`
   - Codex / ACP / Remote Tools: `docs/codex-remote.md`, `docs/acp-remote.md`, `docs/remote-tools.md`, `docs/session-transfer.md`
   - Self-hosted Server scope: `apps/server/README.zh.md` (do **not** implement full-site `docs/server.md` features in `apps/server`)
   - Fork-only metric & benchmark runners (never commit `artifacts/`):
     - Loop 1 code health: `node .stitch/code-health.mjs` → `artifacts/code-health-baseline.json`
     - Loop 2/4/5/7 deterministic static & contract metrics: `node .stitch/metrics.mjs` → `artifacts/stitch-metrics.json`
     - Loop 6 offline performance benchmarks (same-host A/B via `--compare`): `node .stitch/perf-benchmark.mjs` → `artifacts/perf-benchmark.json`
3. Respect repository boundaries (`AGENTS.md` + `scripts/check-repository-contracts.mjs`):
   - **Forbidden**: multi-account Server, Remote Web session UI, Admin UI/API, DB/ORM/queue, K8s/Terraform, general Host FS writes (only the 7 registered write exceptions), `apps/server-web`, `apps/web`, or `examples/mock-host`.
   - **Static capability allowlists**: do **not** add FS-write, socket `.listen()`, or `child_process` calls outside the files allowlisted in `scripts/check-repository-contracts.mjs`. Never widen allowlists merely to make ordinary handlers pass CI; only maintain allowlists (and `scripts/check-repository-contracts.test.mjs`) when intentionally introducing, splitting, renaming, or removing a dedicated boundary-owner module.
   - **Browser-only layer isolation**: never import Node builtins or `ws` inside `packages/app-core/src/**`, `packages/plugin/src/client/**`, or `packages/plugin/src/acp/virtual-*`.
   - **No pure-UI unit tests**: do not add unit tests for copy, icons, colors, layout, or source-string matching.

## 2. Implementation & Security Self-Audit

Before finalizing a spec or PR, explicitly verify every applicable invariant:

- **Envelope & allowlist discipline**
  - Validate the actual top-level Typert/HTTP argument envelope (guard against nested `args.request` alias shadowing).
  - Never add directory-listing/change-watching endpoints (`workspaceFiles/list`, `workspaceFiles/changes`) into `WORKSPACE_FILE_READ_ENDPOINTS` (that would widen `/tmp` or `danger-full-access` read exemptions).
  - Keep `plugin-route-bridge.ts` and `HarnessRemoteBridge` `dsBot/call` strictly inside the approved DS-Bot endpoint allowlist (block `dsh-update-install`, `phone-*`, desktop-control endpoints; sanitize `set-prefs` to strip `payload.css` and `COMPUTER_APPEARANCE_KEYS`); stay within the **7 registered restricted write exceptions** (including #7 `plugin/git-worktree/worktree`); never replay mutations, prompts, approvals, or terminal input.
  - Keep regexes in protocol/header parsers free of polynomial ReDoS.
- **Async, cancellation & concurrency safety**
  - Re-check `AbortSignal.throwIfAborted()` and auth/revocation/containment state **after** every `await` boundary (`await body(req)`, `await resolveWorkspaceRoot(...)`, `await stat(...)`, etc.).
  - Preserve persist-then-commit atomicity for state mutation + credential/token issuance (roll back in-memory/persisted mutations if `issue`/`save` throws).
  - Clean up every ephemeral listener, timer, temp file, stream, and child process on parent connection close, replacement, abort, or path switch.
- **Cross-platform & version compatibility**
  - Handle Windows drive letters, UNC paths, junctions/symlinks, and case-insensitive paths alongside POSIX.
  - Never hardcode semver ceilings like `minor === 2` (support `0.3.0+` / `1.0.0+`); preserve legacy `< 0.1.7` path-less `workspaceFiles/changes` behavior when `path` is omitted.
  - Probe external native WebRTC with `ELECTRON_RUN_AS_NODE=1` and reject Electron before loading.
- **Zero-secret logging & responsible disclosure**
  - Never log tokens, private keys, pairing codes, QR data, prompts, source code, private paths, or tool/terminal output.
  - Bundle minimal, synthetic fail-closed regression unit tests with fix PRs; never publish weaponized exploit PoCs or unpatched vulnerability details in public Issues or PRs (follow `CONTRIBUTING.zh.md`).
- **Test quality**
  - Place new tests in dedicated or accurately named `describe` blocks.
  - Group multi-variant security/protocol matrices into isolated scenarios using `scripts/test-scenarios.mjs` (never add `skip`/`exclude`).
  - Assert observable behavior, error codes/reasons, and side-effect absence (e.g. `gateway.dispatch` / `gateway.open` not called), not internal implementation details.

## 3. Required Builds & Verification by Touched Area

- **Shared packages (`packages/{protocol,crypto,webrtc,client-core}/src/`)**:
  ```bash
  pnpm --filter './packages/**' -r build
  pnpm -r check
  pnpm exec oxlint --type-aware --quiet packages apps
  ```
  - Note: modifying `packages/{protocol,crypto,webrtc,client-core}` also triggers CI `android-apk` and `ios-build`; when modifying `protocol` or `crypto`, also verify `@dsh-remote/server`, `@dsh-remote/app-core`, and `pnpm exec vitest run apps/harmony/tests`.
- **Plugin (`packages/plugin/src/`) or any shared package bundled into the Host plugin**:
  - Rebuild committed dist bundles (`packages/plugin/dist/index.js`, and `packages/plugin/dist/client.github.js` when `packages/plugin/src/client*` or `client-locale.ts` changes) and verify:
  ```bash
  pnpm --filter ./packages/plugin build
  node scripts/verify-dsh-plugin.mjs
  pnpm --filter ./packages/plugin check
  pnpm --filter ./packages/plugin test
  pnpm exec oxlint --type-aware --quiet packages/plugin
  ```
  - Stage/commit expected dist updates, then confirm zero secondary drift:
  ```bash
  git diff --exit-code -- packages/plugin/dist/index.js packages/plugin/dist/client.github.js
  ```
  - Conditional release/bundling checks (when changing bundling, `NODE_ENV` paths, Origin/WS handling, or runtime/inlined deps):
  ```bash
  NODE_ENV=production pnpm --workspace-concurrency=1 -r build
  DSH_TEST_RELEASE_BUNDLE=1 pnpm --dir packages/plugin exec vitest run tests/host-websocket-origin.test.ts
  node scripts/verify-packed-webrtc.mjs
  ```
  - Note: always use path filters (`./packages/plugin`, `./packages/tui`, `./packages/tui-plugin`), never bare duplicate package names.
- **Shared mobile core (`packages/app-core/`)**:
  ```bash
  pnpm --filter @dsh-remote/app-core check
  pnpm --filter @dsh-remote/app-core test
  pnpm --filter @dsh-remote/android check
  pnpm --dir apps/ios check
  pnpm exec oxlint --type-aware --quiet packages/app-core apps/android apps/ios
  ```
  - Note: Node tests never replace real Android/iOS device verification; never commit `packages/app-core/src/generated/` or modify `packages/app-core/src/vendor/ds-bot/`.
- **Self-hosted Server (`apps/server/`)**:
  ```bash
  pnpm --filter @dsh-remote/protocol build
  pnpm --filter @dsh-remote/server build
  pnpm --filter @dsh-remote/server check
  pnpm --filter @dsh-remote/server test
  pnpm exec oxlint --type-aware --quiet apps/server
  ```
- **Browser extension (`apps/browser/`)**:
  ```bash
  pnpm --filter @dsh-remote/browser build
  pnpm --filter @dsh-remote/browser check
  pnpm --filter @dsh-remote/browser test
  pnpm exec oxlint --type-aware --quiet apps/browser
  ```
- **TUI package (`packages/tui*`)**:
  ```bash
  pnpm --filter ./packages/tui-plugin check
  pnpm --filter ./packages/tui-plugin test
  ```
- **All PRs**:
  ```bash
  node scripts/check-repository-contracts.mjs
  node --test scripts/check-repository-contracts.test.mjs
  ```

## 4. Packaging, Hygiene & Upstream Promotion Rules

- **Root `package.json`**: never add `scripts`, `private: true`, or `repository.directory`.
- **Forbidden tracked files**: never commit `apps/server/data/`, `.env*` (except `.env.example`), `packages/plugin/dist/client.js`, `packages/app-core/src/generated/`, `artifacts/`, or `docs/screenshots/`.
- **Lockfile & version hygiene**: never leave unrelated `pnpm-lock.yaml` changes or bump package versions in ordinary fix/feature PRs.
- **`docs/TODO.md`**: keep the Metro `@noble/hashes/crypto.js` fallback TODO until fixed.
- **`locale/` parity**: keep `locale/*.json` and `locale/README.*.md` byte-for-byte identical with `packages/plugin/locale/`.
- **Stitch PR isolation**: `stitch/*` PRs must never modify `.stitch/`, `.github/ISSUE_TEMPLATE/00-bot-task.yml`, or `.github/workflows/{sync-upstream-main,sync-upstream-in-flight,stitch-pr-guardrails}.yml`.
- **Upstream PR hygiene**: when promoting a verified fix to `liguobao/ds-harness-remote`, cherry-pick/apply onto clean `origin/main` so zero fork-only files leak upstream.
