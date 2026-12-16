# Upstream In-Flight Work (Do-Not-Overlap Registry)

> Auto-generated fork-only registry from `liguobao/ds-harness-remote` by `.github/workflows/sync-upstream-in-flight.yml`.
> **Do NOT submit `.stitch/` or fork-only workflows (`.github/workflows/sync-upstream-*.yml`, `.github/workflows/stitch-pr-guardrails.yml`) upstream.**

## Instructions for Stitch Loop & Automated Agents

1. **Read this file and `.stitch/GUARDRAILS.md` before selecting any optimization, bugfix, or refactor target.**
2. **Skip any topic that overlaps with an Active Upstream Open PR below**, even if the issue still exists on `main`.
3. **Avoid editing files listed under Hot-Zone Files** unless the change is strictly orthogonal and addresses a distinct root cause.
4. **Prefer under-served modules** not currently claimed in the Hot-Zone Directories table.
5. **Follow `.stitch/GUARDRAILS.md`** for security/concurrency invariants, required bundle rebuilds, and verification commands before opening a PR.
6. When promoting a change upstream, always branch from clean upstream `main` (never include `.stitch/`).

## Hot-Zone Directories (Currently Claimed by Open Upstream PRs)

| Directory / Area | Open Upstream PRs |
| --- | --- |
| `apps/harmony` | #1013, #1004 |
| `apps/server` | #1009 |
| `apps/server/src` | #1009, #856 |
| `cordis.patch.yml` | #1030 |
| `fixtures/pbt-traceability.json` | #862 |
| `package.json` | #1000, #862 |
| `packages/app-core/src/app` | #1029 |
| `packages/app-core/src/lib` | #1029, #858 |
| `packages/app-core/src/locales` | #1028 |
| `packages/app-core/src/screens` | #1028, #1009, #957, #858 |
| `packages/app-core/src/services` | #1029, #1009, #858, #856 |
| `packages/app-core/src/state` | #1029, #1028, #858 |
| `packages/app-core/src/ui` | #957 |
| `packages/client-core/src` | #1009, #861, #856 |
| `packages/crypto/src` | #857 |
| `packages/p2p` | #1029 |
| `packages/p2p/src` | #1029 |
| `packages/plugin` | #1030, #990, #862 |
| `packages/plugin/src` | #1032, #1030, #1027, #1020, #1017, #1011, #1009, #1000, #999, #995, #990, #861, #859, #856, #776 |
| `packages/plugin/src/acp` | #859 |
| `packages/plugin/src/client` | #1020, #1017, #1011, #999, #990, #861 |
| `packages/plugin/src/model-share` | #1032, #1031, #1027 |
| `packages/protocol` | #1009 |
| `packages/protocol/src` | #1009, #857 |
| `packages/tui` | #862 |
| `packages/tui-plugin` | #1030, #862 |
| `packages/webrtc/src` | #857, #856 |
| `patches/werift@0.26.0.patch` | #1000 |
| `scripts/check-pbt-traceability.mjs` | #862 |
| `scripts/check-repository-contracts.d.mts` | #862 |
| `scripts/e2e` | #854 |
| `scripts/formal-verify.mjs` | #862 |
| `scripts/install.sh` | #1001 |
| `scripts/pbt.d.mts` | #862 |
| `scripts/pbt.mjs` | #862 |
| `scripts/verify-install-migration.sh` | #1001 |

## Active Upstream Open PRs (26)

### #1032: fix(plugin): restore legacy remote-host replayState on Host using localHostId
- Author: `@luojiyin1987` | Draft: yes | Branch: `fix/model-share-host-legacy-replay-state-1025`
- Touched files: `packages/plugin/src/index.ts`, `packages/plugin/src/model-share/host.ts`, `packages/plugin/src/service.ts`, `packages/plugin/tests/model-share-e2e.test.ts`, `packages/plugin/tests/model-share.test.ts`

### #1031: fix(plugin): unwrap same-Host model-share sources on borrower to preserve replayState
- Author: `@luojiyin1987` | Draft: yes | Branch: `fix/model-share-borrower-replay-state-1025`
- Touched files: `packages/plugin/src/model-share/adapter.ts`, `packages/plugin/tests/model-share-e2e.test.ts`, `packages/plugin/tests/model-share.test.ts`

### #1030: fix: keep agent backends disabled by default
- Author: `@luojiyin1987` | Draft: yes | Branch: `fix/agent-backends-opt-in`
- Touched files: `README.md`, `cordis.patch.yml`, `docs/acp-remote.md`, `docs/codex-remote.md`, `docs/design/PRODUCT.md`, `docs/design/plugin/functional-design.md`, `packages/plugin/cordis.patch.yml`, `packages/plugin/src/config.ts`, `packages/plugin/tests/acp-gateway.test.ts`, `packages/plugin/tests/config.test.ts`, `packages/tui-plugin/cordis.patch.yml`

### #1029: Codex/p2p lan
- Author: `@liguobao` | Branch: `codex/p2p-lan`
- Touched files: `packages/app-core/src/app/use-app-lifecycle.ts`, `packages/app-core/src/lib/network-route.ts`, `packages/app-core/src/services/connection-log.ts`, `packages/app-core/src/services/connection-recovery.ts`, `packages/app-core/src/services/connection.ts`, `packages/app-core/src/services/network-route.ts`, `packages/app-core/src/services/relay-upgrade.ts`, `packages/app-core/src/services/remote-runtime.ts`, `packages/app-core/src/services/secure-transport.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/tests/app-lifecycle-hooks.test.ts`, `packages/app-core/tests/connection-log.test.ts`, `packages/app-core/tests/connection-recovery.test.ts`, `packages/app-core/tests/connection.test.ts`, _(+12 more)_

### #1028: fix(app-core): 显示模型重试进度并修复会话失败提示的样式和排序
- Author: `@canghai666x` | Branch: `fix/mobile-model-retry-and-failure-order`
- Touched files: `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/src/state/event-reducer.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-event-actions.ts`, `packages/app-core/src/state/session-state.ts`, _(+4 more)_

### #1027: fix(plugin): preserve model-share replayState across borrower/Host boundary
- Author: `@luojiyin1987` | Branch: `fix/model-share-replay-state-1025`
- Touched files: `packages/plugin/src/index.ts`, `packages/plugin/src/model-share/adapter.ts`, `packages/plugin/src/model-share/host.ts`, `packages/plugin/src/model-share/replay-source.ts`, `packages/plugin/src/service.ts`, `packages/plugin/tests/model-share-e2e.test.ts`, `packages/plugin/tests/model-share.test.ts`

### #1020: feat(plugin): alert Desktop when a connected Remote task finishes
- Author: `@zzalancelot` | Branch: `feat/desktop-task-notifications`
- Touched files: `packages/plugin/src/client-attention.ts`, `packages/plugin/src/client-capabilities.ts`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime-contract.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/navigation.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/task-notifications.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/config.ts`, `packages/plugin/src/control-runtime.ts`, `packages/plugin/src/service.ts`, _(+6 more)_

### #1017: fix(plugin): keep the Desktop remote status strip clear of titlebar controls
- Author: `@zzalancelot` | Branch: `fix/desktop-remote-header-clearance`
- Touched files: `packages/plugin/src/client.ts`, `packages/plugin/src/client/header-clearance.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/tests/header-clearance.test.ts`

### #1013: fix(harmony): 切换智能体 / DS-Bot 时选中样式不刷新
- Author: `@chengxuyuanXie` | Branch: `feat/harmony-workspace-tab-style`
- Touched files: `apps/harmony/entry/src/main/ets/ui/WorkspaceToolbar.ets`

### #1011: feat: localize browser name
- Author: `@smmisha` | Branch: `feat/localized-browser-name-updated`
- Touched files: `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/presentation.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/tests/remote-web-browser-name.test.ts`

### #1009: feat(server): add configurable TURN/Relay upload limit
- Author: `@Yubiao-Li` | Branch: `feat/server-configurable-relay-upload-limit`
- Touched files: `apps/server/.env.example`, `apps/server/README.md`, `apps/server/README.zh.md`, `apps/server/compose.yaml`, `apps/server/src/config.ts`, `apps/server/src/gateway.ts`, `apps/server/src/main.ts`, `apps/server/src/server.ts`, `apps/server/tests/server.test.ts`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/app-core/src/screens/chat-files.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/use-chat-attachments.ts`, `packages/app-core/src/screens/workspace-file-viewer.tsx`, _(+27 more)_

### #1004: feat(harmony): add Ask Agent selection quote and collapsible quote cards
- Author: `@dreamfarer-space` | Branch: `upstream/harmony-ask-agent-quote-cards`
- Touched files: `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`, `apps/harmony/entry/src/main/ets/services/SecureStore.ets`, `apps/harmony/entry/src/main/ets/util/ComposerQuotes.ets`, `apps/harmony/tests/composer-quotes.test.ts`, `apps/harmony/tests/secure-store.test.ts`

### #1001: fix(installer): resolve DSH 0.3 YAML parser and isolate Linux PATH launcher
- Author: `@luojiyin1987` | Branch: `fix/installer-dsh-user-nvm`
- Touched files: `scripts/install.sh`, `scripts/verify-install-migration.sh`

### #1000: fix(plugin): iceServers 为空或仅 TURN 时不再静默回退 werift 内置 Google STUN (#965)
- Author: `@yuxuan-fan` | Branch: `fix/ice-no-silent-google-stun`
- Touched files: `docs/network.md`, `package.json`, `packages/plugin/src/client-connection.ts`, `packages/plugin/src/ice-servers.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/transport-upgrade.ts`, `packages/plugin/tests/ice-servers.test.ts`, `packages/plugin/tests/werift-rtc.test.ts`, `patches/werift@0.26.0.patch`

### #999: fix(plugin): stop repeated LAN status probes on local pages
- Author: `@luojiyin1987` | Branch: `fix/desktop-lan-status-probe`
- Touched files: `packages/plugin/src/client.ts`, `packages/plugin/src/client/lan-web.ts`, `packages/plugin/tests/plugin-route-client.test.ts`

### #995: fix(webrtc): keep the Hyper-V external switch as a physical LAN uplink
- Author: `@gongfpp` | Branch: `fix/993-vethernet-bridge`
- Touched files: `packages/plugin/src/native-rtc-helper.ts`, `packages/plugin/src/werift-rtc.ts`, `packages/plugin/tests/werift-rtc.test.ts`

### #990: fix(plugin): 对齐远程工作台登录、配对与主机目录选择界面
- Author: `@hairyfbot` | Branch: `dsh/rework-remote-workbench-ui`
- Touched files: `packages/plugin/package.json`, `packages/plugin/scripts/build-bundles.mjs`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/login.ts`, `packages/plugin/src/client/pairing.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/workspaces.ts`

### #957: style(app-core): unify hairline borders, continuous corners, and inline elevation
- Author: `@dreamfarer-space` | Branch: `upstream/unify-borders-corners-elevation`
- Touched files: `packages/app-core/src/screens/chat-appearance-screen.tsx`, `packages/app-core/src/screens/chat/styles.ts`, `packages/app-core/src/ui/code-block.tsx`, `packages/app-core/src/ui/components.tsx`, `packages/app-core/src/ui/file-card.tsx`, `packages/app-core/src/ui/platform-style.ts`, `packages/app-core/src/ui/quote-preview.tsx`, `packages/app-core/src/ui/review-card.tsx`

### #862: test: 增加 PBT 家族与形式化状态机验证
- Author: `@Aa728848` | Branch: `test/pbt-formal-infra`
- Touched files: `README.ja.md`, `README.md`, `README.zh.md`, `apps/browser/tests/browser.pbt.test.ts`, `apps/harmony/tests/harmony.pbt.test.ts`, `apps/server/tests/server.pbt.test.ts`, `docs/CHANGELOG.md`, `docs/TODO.md`, `docs/compatibility.md`, `docs/compatibility.zh.md`, `fixtures/pbt-traceability.json`, `package.json`, `packages/app-core/tests/app-core.pbt.test.ts`, `packages/client-core/tests/client-core.pbt.test.ts`, `packages/crypto/tests/crypto.pbt.test.ts`, _(+18 more)_

### #861: refactor(client): 复用分块传输循环与客户端 UI 辅助
- Author: `@Aa728848` | Branch: `refactor/client-transfer-ui`
- Touched files: `packages/client-core/src/acp-client.ts`, `packages/client-core/src/chunked-transfer.ts`, `packages/client-core/src/codex-client.ts`, `packages/plugin/src/client/oauth-qr.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/virtual-peer-transfer.ts`, `packages/plugin/tests/settings-inline-signin.test.ts`

### #859: perf(host): 优化 ACP 历史读取与 Turn Diff 批量 IO
- Author: `@Aa728848` | Branch: `perf/host-acp-io`
- Touched files: `packages/plugin/src/acp/adapters/antigravity-process.ts`, `packages/plugin/src/acp/adapters/antigravity/transcript-watcher.ts`, `packages/plugin/src/acp/adapters/claude-process.ts`, `packages/plugin/src/acp/adapters/history-reader-pool.ts`, `packages/plugin/src/acp/adapters/isolated-process.ts`, `packages/plugin/src/acp/adapters/opencode-process.ts`, `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts`, `packages/plugin/src/workspace-git.ts`, `packages/plugin/src/workspace-turn-diff.ts`, `packages/plugin/tests/antigravity-transcript-watcher.test.ts`

### #858: perf(app-core): 优化历史归约、搜索与工作区树热路径
- Author: `@Aa728848` | Branch: `perf/app-core-hotpaths`
- Touched files: `packages/app-core/src/lib/workspace-tree.ts`, `packages/app-core/src/screens/chat/chat-search.ts`, `packages/app-core/src/services/cursor.ts`, `packages/app-core/src/state/event-reducer.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/tests/chat-search.test.ts`, `packages/app-core/tests/event-reducer.test.ts`, `packages/app-core/tests/markdown-incremental-parse.test.ts`, `packages/app-core/tests/workspace-tree.test.ts`

### #857: perf: 加速协议、加密与 RTC 分片热路径
- Author: `@Aa728848` | Branch: `perf/protocol-crypto`
- Touched files: `packages/crypto/src/index.ts`, `packages/crypto/src/node-chacha-poly.ts`, `packages/crypto/src/noise.ts`, `packages/protocol/src/base64.ts`, `packages/protocol/src/index.ts`, `packages/protocol/src/wire-json.ts`, `packages/protocol/tests/control-frame.test.ts`, `packages/protocol/tests/protocol.test.ts`, `packages/webrtc/src/rtc-chunking.ts`

### #856: security: 加固控制面、上传、路径与并发边界
- Author: `@Aa728848` | Branch: `security/fail-closed-concurrency`
- Touched files: `apps/server/src/gateway.ts`, `apps/server/src/server.ts`, `apps/server/src/store.ts`, `packages/app-core/src/services/native-chacha-poly.ts`, `packages/client-core/src/harness-alpha-client.ts`, `packages/plugin/src/control-route.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/host-pairing.ts`, `packages/plugin/src/loopback-host.ts`, `packages/plugin/src/remote-directory-browser.ts`, `packages/plugin/src/remote-file-download.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/server-credentials.ts`, `packages/plugin/src/workspace-path-guard.ts`, `packages/plugin/src/workspace-upload.ts`, _(+3 more)_

### #854: test(e2e): 增加真实 Host/客户端兼容矩阵
- Author: `@Aa728848` | Branch: `test/compat-e2e-matrix`
- Touched files: `apps/server/tests/e2e-compat.test.ts`, `docs/compatibility.md`, `docs/compatibility.zh.md`, `scripts/e2e/README.md`, `scripts/e2e/compat-matrix.ts`, `scripts/e2e/compat-peer.ts`

### #776: fix(plugin): let session/list and session/message run without a workspaceId
- Author: `@sailtrack410` | Branch: `fix/issue-587`
- Touched files: `packages/plugin/src/remote-session-tools.ts`, `packages/plugin/src/remote-tools.ts`, `packages/plugin/tests/remote-session-tools.test.ts`

## Hot-Zone Source Files (156)

- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#1004)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#1004)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#1004)
- `apps/harmony/entry/src/main/ets/services/SecureStore.ets` (#1004)
- `apps/harmony/entry/src/main/ets/ui/WorkspaceToolbar.ets` (#1013)
- `apps/harmony/entry/src/main/ets/util/ComposerQuotes.ets` (#1004)
- `apps/server/.env.example` (#1009)
- `apps/server/compose.yaml` (#1009)
- `apps/server/src/config.ts` (#1009)
- `apps/server/src/gateway.ts` (#1009, #856)
- `apps/server/src/main.ts` (#1009)
- `apps/server/src/server.ts` (#1009, #856)
- `apps/server/src/store.ts` (#856)
- `cordis.patch.yml` (#1030)
- `fixtures/pbt-traceability.json` (#862)
- `package.json` (#1000, #862)
- `packages/app-core/src/app/use-app-lifecycle.ts` (#1029)
- `packages/app-core/src/lib/network-route.ts` (#1029)
- `packages/app-core/src/lib/workspace-tree.ts` (#858)
- `packages/app-core/src/locales/de-DE.ts` (#1028)
- `packages/app-core/src/locales/en-US.ts` (#1028)
- `packages/app-core/src/locales/es-ES.ts` (#1028)
- `packages/app-core/src/locales/fr-FR.ts` (#1028)
- `packages/app-core/src/locales/ja-JP.ts` (#1028)
- `packages/app-core/src/locales/ru-RU.ts` (#1028)
- `packages/app-core/src/locales/uk-UA.ts` (#1028)
- `packages/app-core/src/locales/zh-CN.ts` (#1028)
- `packages/app-core/src/locales/zh-TW.ts` (#1028)
- `packages/app-core/src/screens/chat-appearance-screen.tsx` (#957)
- `packages/app-core/src/screens/chat-files.ts` (#1009)
- `packages/app-core/src/screens/chat-screen.tsx` (#1028, #1009)
- `packages/app-core/src/screens/chat/chat-search.ts` (#858)
- `packages/app-core/src/screens/chat/messages.tsx` (#1028)
- `packages/app-core/src/screens/chat/styles.ts` (#957)
- `packages/app-core/src/screens/chat/use-chat-attachments.ts` (#1009)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#1009)
- `packages/app-core/src/screens/workspace-files-panel.tsx` (#1009)
- `packages/app-core/src/services/connection-log.ts` (#1029)
- `packages/app-core/src/services/connection-recovery.ts` (#1029)
- `packages/app-core/src/services/connection.ts` (#1029, #1009)
- `packages/app-core/src/services/cursor.ts` (#858)
- `packages/app-core/src/services/inbound-share-apply.ts` (#1009)
- `packages/app-core/src/services/native-chacha-poly.ts` (#856)
- `packages/app-core/src/services/network-route.ts` (#1029)
- `packages/app-core/src/services/relay-upgrade.ts` (#1029)
- `packages/app-core/src/services/remote-runtime.ts` (#1029)
- `packages/app-core/src/services/secure-transport.ts` (#1029)
- `packages/app-core/src/state/connection-actions.ts` (#1029)
- `packages/app-core/src/state/event-reducer.ts` (#1028, #858)
- `packages/app-core/src/state/session-actions.ts` (#1028)
- `packages/app-core/src/state/session-event-actions.ts` (#1028)
- `packages/app-core/src/state/session-runtime.ts` (#858)
- `packages/app-core/src/state/session-state.ts` (#1028)
- `packages/app-core/src/state/store-state.ts` (#1029, #1028)
- `packages/app-core/src/ui/code-block.tsx` (#957)
- `packages/app-core/src/ui/components.tsx` (#957)
- `packages/app-core/src/ui/file-card.tsx` (#957)
- `packages/app-core/src/ui/platform-style.ts` (#957)
- `packages/app-core/src/ui/quote-preview.tsx` (#957)
- `packages/app-core/src/ui/review-card.tsx` (#957)
- `packages/client-core/src/acp-client.ts` (#861)
- `packages/client-core/src/chunked-transfer.ts` (#861)
- `packages/client-core/src/codex-client.ts` (#861)
- `packages/client-core/src/harness-alpha-client.ts` (#856)
- `packages/client-core/src/remote-gateway.ts` (#1009)
- `packages/client-core/src/workspace-download.ts` (#1009)
- `packages/crypto/src/index.ts` (#857)
- `packages/crypto/src/node-chacha-poly.ts` (#857)
- `packages/crypto/src/noise.ts` (#857)
- `packages/p2p/src/connect-p2p.ts` (#1029)
- `packages/p2p/src/lan.ts` (#1029)
- `packages/p2p/src/node.ts` (#1029)
- `packages/p2p/src/shared-key.ts` (#1029)
- `packages/p2p/tsconfig.json` (#1029)
- `packages/plugin/cordis.patch.yml` (#1030)
- `packages/plugin/package.json` (#990, #862)
- `packages/plugin/scripts/build-bundles.mjs` (#990)
- `packages/plugin/src/acp/adapters/antigravity-process.ts` (#859)
- `packages/plugin/src/acp/adapters/antigravity/transcript-watcher.ts` (#859)
- `packages/plugin/src/acp/adapters/claude-process.ts` (#859)
- `packages/plugin/src/acp/adapters/history-reader-pool.ts` (#859)
- `packages/plugin/src/acp/adapters/isolated-process.ts` (#859)
- `packages/plugin/src/acp/adapters/opencode-process.ts` (#859)
- `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts` (#859)
- `packages/plugin/src/client-attention.ts` (#1020)
- `packages/plugin/src/client-capabilities.ts` (#1020, #1009)
- `packages/plugin/src/client-connection.ts` (#1000)
- `packages/plugin/src/client-control.ts` (#1020)
- `packages/plugin/src/client-locale.ts` (#1020, #1011, #990)
- `packages/plugin/src/client-runtime-contract.ts` (#1020, #1009)
- `packages/plugin/src/client-runtime.ts` (#1020, #1009)
- `packages/plugin/src/client.ts` (#1020, #1017, #999)
- `packages/plugin/src/client/header-clearance.ts` (#1017)
- `packages/plugin/src/client/lan-web.ts` (#999)
- `packages/plugin/src/client/login.ts` (#990)
- `packages/plugin/src/client/navigation.ts` (#1020)
- `packages/plugin/src/client/oauth-qr.ts` (#861)
- `packages/plugin/src/client/pairing.ts` (#990)
- `packages/plugin/src/client/presentation.ts` (#1011)
- `packages/plugin/src/client/settings.ts` (#1020, #990, #861)
- `packages/plugin/src/client/shell.ts` (#1020, #1017, #990)
- `packages/plugin/src/client/task-notifications.ts` (#1020)
- `packages/plugin/src/client/types.ts` (#1020)
- `packages/plugin/src/client/workspaces.ts` (#1011, #990, #861)
- `packages/plugin/src/config.ts` (#1030, #1020)
- `packages/plugin/src/connection-controller.ts` (#1009)
- `packages/plugin/src/control-route.ts` (#856)
- `packages/plugin/src/control-runtime.ts` (#1020)
- `packages/plugin/src/harness-remote-bridge.ts` (#1009, #856)
- `packages/plugin/src/host-pairing.ts` (#856)
- `packages/plugin/src/ice-servers.ts` (#1000)
- `packages/plugin/src/index.ts` (#1032, #1027)
- `packages/plugin/src/loopback-host.ts` (#856)
- `packages/plugin/src/model-share/adapter.ts` (#1031, #1027)
- `packages/plugin/src/model-share/host.ts` (#1032, #1027)
- `packages/plugin/src/model-share/replay-source.ts` (#1027)
- `packages/plugin/src/native-rtc-helper.ts` (#995)
- `packages/plugin/src/remote-directory-browser.ts` (#856)
- `packages/plugin/src/remote-file-download.ts` (#856)
- `packages/plugin/src/remote-file-upload.ts` (#1009)
- `packages/plugin/src/remote-session-tools.ts` (#776)
- `packages/plugin/src/remote-tools.ts` (#776)
- `packages/plugin/src/remote-upload-client.ts` (#1009)
- `packages/plugin/src/server-connection.ts` (#1009, #1000, #856)
- `packages/plugin/src/server-credentials.ts` (#856)
- `packages/plugin/src/service.ts` (#1032, #1027, #1020, #1009)
- `packages/plugin/src/transport-upgrade.ts` (#1000)
- `packages/plugin/src/types.ts` (#1009)
- `packages/plugin/src/virtual-peer-transfer.ts` (#861)
- `packages/plugin/src/werift-rtc.ts` (#995)
- `packages/plugin/src/workspace-git.ts` (#859)
- `packages/plugin/src/workspace-path-guard.ts` (#856)
- `packages/plugin/src/workspace-transfer-limits.ts` (#1009)
- `packages/plugin/src/workspace-turn-diff.ts` (#859)
- `packages/plugin/src/workspace-upload.ts` (#1009, #856)
- `packages/protocol/package.json` (#1009)
- `packages/protocol/src/base64.ts` (#857)
- `packages/protocol/src/format.ts` (#1009)
- `packages/protocol/src/index.ts` (#1009, #857)
- `packages/protocol/src/wire-json.ts` (#857)
- `packages/tui-plugin/cordis.patch.yml` (#1030)
- `packages/tui-plugin/package.json` (#862)
- `packages/tui/package.json` (#862)
- `packages/webrtc/src/adaptive-transport.ts` (#856)
- `packages/webrtc/src/control-lease.ts` (#856)
- `packages/webrtc/src/rtc-chunking.ts` (#857)
- `patches/werift@0.26.0.patch` (#1000)
- `scripts/check-pbt-traceability.mjs` (#862)
- `scripts/check-repository-contracts.d.mts` (#862)
- `scripts/e2e/compat-matrix.ts` (#854)
- `scripts/e2e/compat-peer.ts` (#854)
- `scripts/formal-verify.mjs` (#862)
- `scripts/install.sh` (#1001)
- `scripts/pbt.d.mts` (#862)
- `scripts/pbt.mjs` (#862)
- `scripts/verify-install-migration.sh` (#1001)

## Recent Open Upstream Issues (Top 30)

- #1036: [Bug]: RN 待处理收件箱遗漏电脑端发起的 Harness 会话，重启 app 也无法恢复
- #1035: [Feature]: 统一移动端 Agent 与 Bot 的运行中发送交互，单条消息可临时排队或插话且不改默认偏好 [accessibility, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1034: [Feature]: Android / iOS Bot 模式跟进 DS-Bot 0.4.13，优先补齐群目标控制、DeepView 卡片和附件分块上传 [area: host, area: plugins, area: ui, bug, compatibility, enhancement, platform: android, platform: ios]
- #1026: [Bug]: 跨设备模型共享流缓冲上限（512 chunk）过低，thinking 模型突发输出时触发 MODEL_SHARE_BUFFER_LIMIT [area: connection, area: host, area: plugins, bug, performance]
- #1025: [Bug]: 跨设备模型共享丢失 pi-ai replayState，Responses thinking 模型工具调用后 400 reasoning_text [area: host, area: plugins, bug, compatibility]
- #1024: [Bug]: /ds-harness-remote/settings.get 与 /status 各重复请求 2 次，4 次累计 17.1s [area: host, area: plugins, area: ui, bug, performance]
- #1023: [Feature]: Self-hosted Server: reauthorize a headless Host without allowing new enrollment [area: host, area: server, enhancement, question, security]
- #1018: [Bug]: 建议连接三方 agent 功能默认关闭，agy acp 存在被封禁风险 [area: host, area: plugins, bug, compatibility, enhancement]
- #1008: [Feature]: 移动端显示 DeepSeek 官方账户余额 [area: host, area: ui, enhancement, platform: android, platform: ios]
- #1007: [Bug]: [Desktop 0.3.0-rc.1] 侧栏没有 Remote：dist/client.js 仍是旧式裸 IIFE，未使用 window.__ModuleLoader__.load [area: host, area: plugins, area: ui, bug, compatibility, status: needs-info]
- #1005: [Bug]: 桌面端切到远端后，会话已切换，侧边栏仍显示本机「本地内核」且缺少远端「最近活动」 [area: host, area: plugins, area: ui, compatibility, enhancement, question]
- #998: [Feature]: Brazilian Portuguese (pt-BR) for the Android and iOS app [area: ui, enhancement, platform: android, platform: ios]
- #996: [性能]: Host 与 React Native 客户端高频热路径排查（按触发频率排序） [area: connection, area: host, area: plugins, area: ui, enhancement, performance, platform: android, platform: ios]
- #993: [Bug]: Windows vEthernet (External Switch) 被 ^veth 正则过滤导致同局域网无法直连 [area: connection, area: host, bug, compatibility]
- #989: [Bug]: DSH 桌面本地模式下每次 DS Bot 请求都触发 /__remote/lan-status 404，控制台持续刷屏 [area: host, area: plugins, bug]
- #980: [Bug]: 远程工作台 UI 全面排查与修复：统一各页面的视觉层级、布局与交互反馈 [area: host, area: plugins, area: ui, bug]
- #979: [Feature] 建议将 Remote 移到侧栏底部用户按钮右侧，避免撑大「返回 DS Bot」按钮 [area: host, area: plugins, area: ui, bug, compatibility, enhancement]
- #977: [Feature]: 安卓震动反馈 [area: ui, enhancement, platform: android]
- #965: ICE 配置获取失败时会静默兜底到 stun.l.google.com（国内不可达），而不是明确失败 [area: connection, area: host, bug, compatibility, enhancement, status: upstream]
- #960: [Bug]: 0.6.11 在 DSH 0.3.0-rc.1 上桌面侧边栏无入口——客户端注册的 sidebar.footer 槽位不存在 [area: host, area: plugins, area: ui, bug, compatibility, status: needs-info]
- #956: [Feature]: RN 活动坞显示 AGY 和 Codex 的结构化待办，重开会话时恢复 AGY、Kimi 清单 [area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #873: [Bug]: ACP 与 AGY (Antigravity) 在移动端 App 使用体验现状问题梳理 [area: host, area: plugins, area: ui, bug, platform: android, platform: ios]
- #871: [Bug]: HarmonyOS PC (HMFS)：凭据锁硬链接被 EPERM 拒绝、私钥 0600 校验无法满足，Remote 无法初始化 [area: host, bug, compatibility]
- #829: [Bug]: Windows 上 Store（MSIX）安装的 Codex 探测不到，Codex 域一直 CODEX_BINARY_UNAVAILABLE [area: host, area: plugins, bug, compatibility]
- #827: [Bug]: [Android][0.6.9] 拍照返回后提示重新连接，刚拍的照片从输入框丢失（主机侧观测到 7 次 CONNECTION_REPLACED） [area: connection, area: ui, bug, compatibility, platform: android]
- #826: [Bug][v0.6.9] Host↔Server 控制连接心跳精确 3×25s 超时（silentMs 75014~75019），credential_refresh 重试把恢复拖到 196 秒 [area: connection, area: host, bug, performance]
- #769: [Feature]: 远程通信与 Relay 传输系统性优化建议（会话分页增量、优先级队列、二进制压缩协议与多网卡直连治理） [area: connection, area: host, area: server, compatibility, enhancement, performance, platform: android, platform: ios, platform: web]
- #746: Hosted installer fails with user-managed Node and mixed pnpm stores [area: host, area: server, bug, compatibility, documentation]
- #698: [Bug][Android] 切后台/息屏即断：WebRTC 数据通道被系统冻结，主机侧确认为对端主动关闭（821 次全为 WebRTC data channel closed.） [area: connection, bug, platform: android, status: needs-info]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
