# Stitch Loop & Automated Agent Guardrails (Fork-Only)

> Fork-only engineering checklist for `dreamfarer-space/ds-harness-remote`.
> **Never submit `.stitch/`, `.github/ISSUE_TEMPLATE/00-bot-task.yml`, or fork-only workflows (`.github/workflows/sync-upstream-*.yml`, `.github/workflows/stitch-pr-guardrails.yml`) to upstream `liguobao/ds-harness-remote`.**

## 1. Before Selecting a Target

1. Read `.stitch/UPSTREAM_IN_FLIGHT.md` first.
   - Skip any topic that overlaps an **Active Upstream Open PR**, even if the bug still exists on `main`.
   - Avoid editing **Hot-Zone Source Files** unless the fix is strictly orthogonal with an independent root cause.
2. Read `AGENTS.md` and the authoritative spec for the area you touch before designing changes:
   - Wire protocol & auth: `docs/protocol.md`, `packages/protocol/src/`, `fixtures/`
   - Plugin & Host boundaries: `docs/design/plugin/functional-design.md`, `docs/plugin-integration.md`
   - Codex / ACP backends: `docs/codex-remote.md`, `docs/acp-remote.md`
   - Self-hosted Server scope: `apps/server/README.zh.md` (do **not** implement full-site `docs/server.md` features in `apps/server`)
3. Respect repository boundaries (`AGENTS.md` + `scripts/check-repository-contracts.mjs`):
   - **Forbidden**: multi-account Server, Remote Web session UI, Admin UI/API, DB/ORM/queue, K8s/Terraform, general Host FS writes, `apps/server-web`, `apps/web`, or adding features to `examples/mock-host`.
   - **Static capability allowlists**: do not add FS-write, socket `.listen()`, or `child_process` calls outside the files allowlisted in `scripts/check-repository-contracts.mjs`.
   - **No pure-UI unit tests**: do not add unit tests for copy, icons, colors, layout, or source-string matching.

## 2. Implementation & Security Self-Audit

Before finalizing a spec or PR, explicitly verify every applicable invariant:

- **Envelope & allowlist discipline**
  - Validate the actual top-level Typert/HTTP argument envelope (guard against nested `args.request` alias shadowing).
  - Never add directory-listing/change-watching endpoints (`workspaceFiles/list`, `workspaceFiles/changes`) into `WORKSPACE_FILE_READ_ENDPOINTS` (that would widen `/tmp` or `danger-full-access` read exemptions).
  - Keep `plugin-route-bridge.ts` and `HarnessRemoteBridge` `dsBot/call` strictly inside the approved DS-Bot endpoint allowlist; never replay mutations, approvals, or terminal input.
- **Async, cancellation & concurrency safety**
  - Re-check `AbortSignal.throwIfAborted()` and auth/revocation state **after** every `await` boundary (`await body(req)`, `await resolveWorkspaceRoot(...)`, `await stat(...)`, etc.).
  - Make state mutation + credential/token issuance atomic (roll back in-memory/persisted mutations if `issue`/`save` throws).
  - Clean up every ephemeral listener, timer, temp file, stream, and child process on parent connection close, replacement, abort, or path switch.
- **Cross-platform & version compatibility**
  - Handle Windows drive letters, UNC paths, junctions/symlinks, and case-insensitive paths alongside POSIX.
  - Never hardcode semver ceilings like `minor === 2` (support `0.3.0+` / `1.0.0+`); preserve legacy `< 0.1.7` path-less `workspaceFiles/changes` behavior when `path` is omitted.
  - Probe external native WebRTC with `ELECTRON_RUN_AS_NODE=1` and reject Electron before loading.
- **Zero-secret logging**
  - Never log tokens, private keys, pairing codes, QR data, prompts, source code, private paths, or tool/terminal output.
- **Test quality**
  - Group multi-variant security/protocol matrices into isolated named scenarios (never use `skip`/`exclude`).
  - Assert observable behavior, error codes/reasons, and side-effect absence (e.g. `gateway.dispatch` / `gateway.open` not called), not internal implementation details.

## 3. Required Builds & Verification by Touched Area

- **Shared packages (`packages/{protocol,crypto,webrtc,client-core}/src/`)**:
  ```bash
  pnpm --filter './packages/**' -r build
  pnpm -r check
  ```
- **Plugin (`packages/plugin/src/`) or any shared package bundled into the Host plugin**:
  - Rebuild committed dist bundles (`packages/plugin/dist/index.js`, and `packages/plugin/dist/client.github.js` when `packages/plugin/src/client/` changes) and verify:
  ```bash
  pnpm --filter ./packages/plugin build
  node scripts/verify-dsh-plugin.mjs
  pnpm --filter ./packages/plugin check
  pnpm --filter ./packages/plugin test
  ```
  - Note: use path filters (`./packages/plugin`, `./packages/tui`, `./packages/tui-plugin`), never bare duplicate names.
- **Self-hosted Server (`apps/server/`)**:
  ```bash
  pnpm --filter @dsh-remote/protocol build
  pnpm --filter @dsh-remote/server build
  pnpm --filter @dsh-remote/server check
  pnpm --filter @dsh-remote/server test
  ```
- **Browser extension (`apps/browser/`)**:
  ```bash
  pnpm --filter @dsh-remote/browser build
  pnpm --filter @dsh-remote/browser check
  pnpm --filter @dsh-remote/browser test
  ```
- **All PRs**:
  ```bash
  node scripts/check-repository-contracts.mjs
  ```

## 4. Packaging, Hygiene & Upstream Promotion Rules

- **Root `package.json`**: never add `scripts`, `private: true`, or `repository.directory`.
- **Forbidden tracked files**: never commit `apps/server/data/`, `.env`, `packages/plugin/dist/client.js`, `artifacts/`, or `docs/screenshots/`.
- **`docs/TODO.md`**: keep the Metro `@noble/hashes/crypto.js` fallback TODO until fixed.
- **`locale/README.*.md`**: keep byte-for-byte identical with `packages/plugin/locale/README.*.md`.
- **Stitch PR isolation**: `stitch/*` PRs must never modify `.stitch/`, `.github/ISSUE_TEMPLATE/00-bot-task.yml`, or `.github/workflows/{sync-upstream-main,sync-upstream-in-flight,stitch-pr-guardrails}.yml`.
- **Upstream PR hygiene**: when promoting a verified fix to `liguobao/ds-harness-remote`, cherry-pick/apply onto clean `origin/main` so zero fork-only files leak upstream.
