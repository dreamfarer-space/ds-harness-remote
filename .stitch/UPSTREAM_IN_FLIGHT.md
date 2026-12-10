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
| `.github/workflows` | #772, #756 |
| `apps/android` | #839, #756 |
| `apps/android/plugins` | #839, #756 |
| `apps/harmony` | #810, #779, #756 |
| `apps/server/src` | #856 |
| `fixtures/pbt-traceability.json` | #862 |
| `packages/app-core` | #839 |
| `packages/app-core/src/lib` | #858, #839, #779, #756 |
| `packages/app-core/src/locales` | #839, #794 |
| `packages/app-core/src/screens` | #858, #839, #794, #779, #756, #747 |
| `packages/app-core/src/services` | #858, #856, #839, #794, #747 |
| `packages/app-core/src/state` | #858, #779, #747 |
| `packages/client-core/src` | #861, #856, #855, #779, #770, #747 |
| `packages/crypto/src` | #857 |
| `packages/plugin/src` | #861, #859, #856, #855, #842, #779, #778, #776, #770, #747, #682 |
| `packages/plugin/src/acp` | #859, #855, #747 |
| `packages/plugin/src/client` | #861, #778 |
| `packages/plugin/src/codex` | #855 |
| `packages/protocol/src` | #857, #779, #747 |
| `packages/webrtc/src` | #857, #856, #770 |
| `scripts/check-pbt-traceability.mjs` | #862 |
| `scripts/check-repository-contracts.d.mts` | #862 |
| `scripts/e2e` | #854 |
| `scripts/formal-verify.mjs` | #862 |
| `scripts/install.sh` | #772 |
| `scripts/pbt.d.mts` | #862 |
| `scripts/pbt.mjs` | #862 |
| `scripts/verify-install-migration.sh` | #772 |

## Active Upstream Open PRs (20)

### #862: test: 增加 PBT 家族与形式化状态机验证
- Author: `@Aa728848` | Branch: `test/pbt-formal-infra`
- Touched files: `apps/browser/tests/browser.pbt.test.ts`, `apps/harmony/tests/harmony.pbt.test.ts`, `apps/server/tests/server.pbt.test.ts`, `fixtures/pbt-traceability.json`, `packages/app-core/tests/app-core.pbt.test.ts`, `packages/client-core/tests/client-core.pbt.test.ts`, `packages/crypto/tests/crypto.pbt.test.ts`, `packages/plugin/tests/plugin.pbt.test.ts`, `packages/protocol/tests/protocol.pbt.test.ts`, `packages/webrtc/tests/webrtc.pbt.test.ts`, `scripts/check-pbt-traceability.mjs`, `scripts/check-repository-contracts.d.mts`, `scripts/formal-verify.mjs`, `scripts/pbt.d.mts`, `scripts/pbt.mjs`, _(+1 more)_

### #861: refactor(client): 复用分块传输循环与客户端 UI 辅助
- Author: `@Aa728848` | Branch: `refactor/client-transfer-ui`
- Touched files: `packages/client-core/src/acp-client.ts`, `packages/client-core/src/chunked-transfer.ts`, `packages/client-core/src/codex-client.ts`, `packages/plugin/src/client/oauth-qr.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/virtual-peer-transfer.ts`, `packages/plugin/tests/settings-inline-signin.test.ts`

### #859: perf(host): 优化 ACP 历史读取与 Turn Diff 批量 IO
- Author: `@Aa728848` | Branch: `perf/host-acp-io`
- Touched files: `packages/plugin/src/acp/adapters/antigravity-process.ts`, `packages/plugin/src/acp/adapters/antigravity/transcript-watcher.ts`, `packages/plugin/src/acp/adapters/claude-process.ts`, `packages/plugin/src/acp/adapters/history-reader-pool.ts`, `packages/plugin/src/acp/adapters/isolated-process.ts`, `packages/plugin/src/acp/adapters/opencode-process.ts`, `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts`, `packages/plugin/src/workspace-git.ts`, `packages/plugin/src/workspace-turn-diff.ts`, `packages/plugin/tests/antigravity-transcript-watcher.test.ts`

### #858: perf(app-core): 优化历史归约、搜索与工作区树热路径
- Author: `@Aa728848` | Branch: `perf/app-core-hotpaths`
- Touched files: `packages/app-core/src/lib/workspace-tree.ts`, `packages/app-core/src/screens/chat/chat-search.ts`, `packages/app-core/src/services/cursor.ts`, `packages/app-core/src/state/event-reducer.ts`, `packages/app-core/src/state/session-event-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/tests/chat-search.test.ts`, `packages/app-core/tests/event-reducer.test.ts`, `packages/app-core/tests/workspace-tree.test.ts`

### #857: perf: 加速协议、加密与 RTC 分片热路径
- Author: `@Aa728848` | Branch: `perf/protocol-crypto`
- Touched files: `packages/crypto/src/index.ts`, `packages/crypto/src/node-chacha-poly.ts`, `packages/crypto/src/noise.ts`, `packages/protocol/src/base64.ts`, `packages/protocol/src/index.ts`, `packages/protocol/src/wire-json.ts`, `packages/protocol/tests/control-frame.test.ts`, `packages/protocol/tests/protocol.test.ts`, `packages/webrtc/src/rtc-chunking.ts`

### #856: security: 加固控制面、上传、路径与并发边界
- Author: `@Aa728848` | Branch: `security/fail-closed-concurrency`
- Touched files: `apps/server/src/gateway.ts`, `apps/server/src/server.ts`, `apps/server/src/store.ts`, `packages/app-core/src/services/native-chacha-poly.ts`, `packages/client-core/src/harness-alpha-client.ts`, `packages/plugin/src/control-route.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/host-pairing.ts`, `packages/plugin/src/loopback-host.ts`, `packages/plugin/src/remote-directory-browser.ts`, `packages/plugin/src/remote-file-download.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/server-credentials.ts`, `packages/plugin/src/workspace-path-guard.ts`, `packages/plugin/src/workspace-upload.ts`, _(+3 more)_

### #855: fix(compat): 兼容新老模型目录端点
- Author: `@Aa728848` | Branch: `fix/compat-endpoint-fallback`
- Touched files: `packages/client-core/src/remote-gateway.ts`, `packages/client-core/tests/stream-transfer.test.ts`, `packages/plugin/src/acp/virtual-harness.ts`, `packages/plugin/src/codex/virtual-harness.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`

### #854: test(e2e): 增加真实 Host/客户端兼容矩阵
- Author: `@Aa728848` | Branch: `test/compat-e2e-matrix`
- Touched files: `docs/compatibility.md`, `docs/compatibility.zh.md`, `packages/plugin/tests/e2e-compat.test.ts`, `scripts/e2e/README.md`, `scripts/e2e/compat-matrix.ts`, `scripts/e2e/compat-peer.ts`

### #842: perf(plugin): use platform-safe Dirent fast-path and bounded concurrent lstat in WorkspaceBridge
- Author: `@dreamfarer-space` | Branch: `upstream/workspace-bridge-dirent-bounded-lstat`
- Touched files: `packages/plugin/src/workspace-bridge.ts`, `packages/plugin/tests/codex-workspace-bridge.test.ts`

### #839: feat(android): accept system shares into the chat composer
- Author: `@zzalancelot` | Branch: `feat/android-system-share`
- Touched files: `apps/android/app.json`, `apps/android/plugins/remote-foreground-service/RemoteForegroundServicePackage.kt`, `apps/android/plugins/remote-foreground-service/RemoteShareIntentModule.kt`, `apps/android/plugins/with-remote-foreground-service.js`, `packages/app-core/App.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, _(+9 more)_

### #810: fix(harmony): inline host-local images, background notifications, in-app file links
- Author: `@chengxuyuanXie` | Branch: `fix/harmony-inline-images-notifications`
- Touched files: `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets`, `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`

### #794: fix: App 端 UI 适配 DS-Bot 0.4.5+/0.4.6：busy 排队/插话、委派状态与等待时间戳
- Author: `@sailtrack410` | Branch: `fix/issue-791`
- Touched files: `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/bot/conversation.tsx`, `packages/app-core/src/screens/bot/styles.ts`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/src/services/bot-catalog.ts`, `packages/app-core/tests/bot-catalog.test.ts`

### #779: fix(plugin): 默认过滤 DSH harness session/list 已归档会话并支持按需拉取
- Author: `@vccddd` | Branch: `agent/issue-768-bug-dsh-harness-session-list-archive`
- Touched files: `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `docs/protocol.md`, `packages/app-core/src/lib/workspace-sessions.ts`, `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/src/state/store.ts`, `packages/app-core/src/state/workspace-actions.ts`, `packages/app-core/tests/error-banner.test.ts`, `packages/app-core/tests/fast-browse.test.ts`, `packages/client-core/src/harness-alpha-client.ts`, _(+12 more)_

### #778: fix(plugin): fall back to the RPC carrier when the control route is rejected
- Author: `@sailtrack410` | Branch: `fix/issue-481`
- Touched files: `packages/plugin/src/client.ts`, `packages/plugin/src/client/control-channel.ts`, `packages/plugin/src/control-route.ts`, `packages/plugin/src/index.ts`, `packages/plugin/tests/client-control-fallback.test.ts`, `packages/plugin/tests/control-channel.test.ts`, `packages/plugin/tests/control-runtime.test.ts`, `packages/plugin/tests/plugin-lifecycle.test.ts`

### #776: fix(plugin): let session/list and session/message run without a workspaceId
- Author: `@sailtrack410` | Branch: `fix/issue-587`
- Touched files: `packages/plugin/src/remote-session-tools.ts`, `packages/plugin/src/remote-tools.ts`, `packages/plugin/tests/remote-session-tools.test.ts`

### #772: fix: install the pnpm DSH uses so the profile store matches
- Author: `@sailtrack410` | Branch: `fix/installer-pnpm-12`
- Touched files: `.github/workflows/ci.yml`, `docs/installation.md`, `docs/installation.zh.md`, `scripts/install.sh`, `scripts/verify-install-migration.sh`

### #770: fix(plugin): 修复多会话下 Relay 建连并发 session/list 触发背压断连
- Author: `@vccddd` | Branch: `agent/issue-766-bug-1290-relay-4-session-list-relay-`
- Touched files: `packages/client-core/src/harness-alpha-client.ts`, `packages/client-core/tests/client-core.test.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/service.ts`, `packages/plugin/src/session-list-cache.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/plugin/tests/session-list-cache.test.ts`, `packages/webrtc/src/index.ts`, `packages/webrtc/src/serial-send.ts`, `packages/webrtc/src/websocket-backpressure.ts`, `packages/webrtc/tests/serial-send.test.ts`

### #756: test: 清理无效与重复测试并补齐 Android/HarmonyOS CI 校验入口
- Author: `@vccddd` | Branch: `agent/issue-752-bug-ci`
- Touched files: `.github/workflows/harmony-hap.yml`, `CONTRIBUTING.md`, `CONTRIBUTING.zh.md`, `apps/android/package.json`, `apps/android/plugins/remote-notification-strings.cjs`, `apps/android/tests/live-task-notification-locales.test.ts`, `apps/harmony/entry/src/ohosTest/ets/testrunner/OpenHarmonyTestRunner.ets`, `apps/harmony/entry/src/ohosTest/module.json5`, `apps/harmony/scripts/run-ohos-test.sh`, `apps/harmony/tests/run-ohos-test.test.ts`, `docs/TODO.md`, `docs/harmony-client.md`, `packages/app-core/src/lib/gated-store.ts`, `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/tests/navigation.test.ts`

### #747: fix(acp): 补齐 ACP 事件序列与历史水位线模型，修复长会话重放重复、运行态卡死与滚动下拽
- Author: `@vccddd` | Branch: `agent/issue-739-bug`
- Touched files: `docs/protocol.md`, `packages/app-core/src/screens/chat/use-chat-scroll.ts`, `packages/app-core/src/services/cursor.ts`, `packages/app-core/src/state/acp-backend-helpers.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-event-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/tests/cursor-frame.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/app-core/tests/use-chat-scroll-tail.test.ts`, `packages/client-core/src/acp-client.ts`, `packages/client-core/tests/acp-client.test.ts`, `packages/plugin/src/acp/gateway.ts`, _(+11 more)_

### #682: fix(plugin): 隔离普通 Node Host 原生 WebRTC 到子进程并在崩溃时回退 werift
- Author: `@vccddd` | Branch: `agent/issue-594-bug-musl-aarch64-wrtc-peerconnection`
- Touched files: `README.ja.md`, `README.md`, `README.zh.md`, `docs/network.md`, `packages/plugin/src/native-rtc-helper.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/werift-rtc.ts`, `packages/plugin/tests/native-rtc-node-probe.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/plugin/tests/werift-rtc.test.ts`

## Hot-Zone Source Files (128)

- `.github/workflows/ci.yml` (#772)
- `.github/workflows/harmony-hap.yml` (#756)
- `apps/android/app.json` (#839)
- `apps/android/package.json` (#756)
- `apps/android/plugins/remote-foreground-service/RemoteForegroundServicePackage.kt` (#839)
- `apps/android/plugins/remote-foreground-service/RemoteShareIntentModule.kt` (#839)
- `apps/android/plugins/remote-notification-strings.cjs` (#756)
- `apps/android/plugins/with-remote-foreground-service.js` (#839)
- `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets` (#810)
- `apps/harmony/entry/src/main/ets/net/HarnessClient.ets` (#810, #779)
- `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets` (#779)
- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#810)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#810, #779)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#810)
- `apps/harmony/entry/src/ohosTest/ets/testrunner/OpenHarmonyTestRunner.ets` (#756)
- `apps/harmony/entry/src/ohosTest/module.json5` (#756)
- `apps/harmony/scripts/run-ohos-test.sh` (#756)
- `apps/server/src/gateway.ts` (#856)
- `apps/server/src/server.ts` (#856)
- `apps/server/src/store.ts` (#856)
- `fixtures/pbt-traceability.json` (#862)
- `packages/app-core/App.tsx` (#839)
- `packages/app-core/src/lib/gated-store.ts` (#756)
- `packages/app-core/src/lib/navigation.ts` (#839)
- `packages/app-core/src/lib/workspace-sessions.ts` (#779)
- `packages/app-core/src/lib/workspace-tree.ts` (#858)
- `packages/app-core/src/locales/de-DE.ts` (#839, #794)
- `packages/app-core/src/locales/en-US.ts` (#839, #794)
- `packages/app-core/src/locales/es-ES.ts` (#839, #794)
- `packages/app-core/src/locales/fr-FR.ts` (#839, #794)
- `packages/app-core/src/locales/ja-JP.ts` (#839, #794)
- `packages/app-core/src/locales/ru-RU.ts` (#839, #794)
- `packages/app-core/src/locales/uk-UA.ts` (#839, #794)
- `packages/app-core/src/locales/zh-CN.ts` (#839, #794)
- `packages/app-core/src/locales/zh-TW.ts` (#839, #794)
- `packages/app-core/src/screens/bot/conversation.tsx` (#794)
- `packages/app-core/src/screens/bot/styles.ts` (#794)
- `packages/app-core/src/screens/chat-files.ts` (#839)
- `packages/app-core/src/screens/chat-screen.tsx` (#839)
- `packages/app-core/src/screens/chat/chat-search.ts` (#858)
- `packages/app-core/src/screens/chat/messages.tsx` (#794)
- `packages/app-core/src/screens/chat/use-chat-scroll.ts` (#747)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#839, #779, #756)
- `packages/app-core/src/services/bot-catalog.ts` (#794)
- `packages/app-core/src/services/cursor.ts` (#858, #747)
- `packages/app-core/src/services/inbound-share-apply.ts` (#839)
- `packages/app-core/src/services/inbound-share.ts` (#839)
- `packages/app-core/src/services/native-chacha-poly.ts` (#856)
- `packages/app-core/src/services/share-intent.ts` (#839)
- `packages/app-core/src/state/acp-backend-helpers.ts` (#747)
- `packages/app-core/src/state/connection-actions.ts` (#779, #747)
- `packages/app-core/src/state/event-reducer.ts` (#858)
- `packages/app-core/src/state/session-actions.ts` (#779, #747)
- `packages/app-core/src/state/session-event-actions.ts` (#858, #747)
- `packages/app-core/src/state/session-runtime.ts` (#858, #779, #747)
- `packages/app-core/src/state/store-state.ts` (#779, #747)
- `packages/app-core/src/state/store.ts` (#779)
- `packages/app-core/src/state/workspace-actions.ts` (#779)
- `packages/client-core/src/acp-client.ts` (#861, #747)
- `packages/client-core/src/chunked-transfer.ts` (#861)
- `packages/client-core/src/codex-client.ts` (#861)
- `packages/client-core/src/harness-alpha-client.ts` (#856, #779, #770)
- `packages/client-core/src/remote-gateway.ts` (#855, #779)
- `packages/crypto/src/index.ts` (#857)
- `packages/crypto/src/node-chacha-poly.ts` (#857)
- `packages/crypto/src/noise.ts` (#857)
- `packages/plugin/src/acp/adapters/antigravity-process.ts` (#859)
- `packages/plugin/src/acp/adapters/antigravity/transcript-watcher.ts` (#859)
- `packages/plugin/src/acp/adapters/claude-process.ts` (#859)
- `packages/plugin/src/acp/adapters/history-reader-pool.ts` (#859)
- `packages/plugin/src/acp/adapters/isolated-process.ts` (#859)
- `packages/plugin/src/acp/adapters/opencode-process.ts` (#859)
- `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts` (#859)
- `packages/plugin/src/acp/gateway.ts` (#747)
- `packages/plugin/src/acp/history-events.ts` (#747)
- `packages/plugin/src/acp/peer-bridge.ts` (#747)
- `packages/plugin/src/acp/virtual-contract.ts` (#747)
- `packages/plugin/src/acp/virtual-harness.ts` (#855)
- `packages/plugin/src/acp/virtual-live.ts` (#747)
- `packages/plugin/src/client-capabilities.ts` (#747)
- `packages/plugin/src/client-runtime-contract.ts` (#747)
- `packages/plugin/src/client-runtime.ts` (#747)
- `packages/plugin/src/client.ts` (#778)
- `packages/plugin/src/client/control-channel.ts` (#778)
- `packages/plugin/src/client/oauth-qr.ts` (#861)
- `packages/plugin/src/client/settings.ts` (#861)
- `packages/plugin/src/client/workspaces.ts` (#861)
- `packages/plugin/src/codex/virtual-harness.ts` (#855)
- `packages/plugin/src/control-route.ts` (#856, #778)
- `packages/plugin/src/harness-remote-bridge.ts` (#856, #855, #779, #770)
- `packages/plugin/src/host-pairing.ts` (#856)
- `packages/plugin/src/index.ts` (#779, #778)
- `packages/plugin/src/loopback-host.ts` (#856)
- `packages/plugin/src/native-rtc-helper.ts` (#682)
- `packages/plugin/src/remote-directory-browser.ts` (#856)
- `packages/plugin/src/remote-file-download.ts` (#856)
- `packages/plugin/src/remote-session-tools.ts` (#776)
- `packages/plugin/src/remote-tools.ts` (#776)
- `packages/plugin/src/server-connection.ts` (#856, #770, #682)
- `packages/plugin/src/server-credentials.ts` (#856)
- `packages/plugin/src/service.ts` (#779, #770, #747)
- `packages/plugin/src/session-list-cache.ts` (#779, #770)
- `packages/plugin/src/session-transfer.ts` (#779)
- `packages/plugin/src/virtual-peer-transfer.ts` (#861)
- `packages/plugin/src/werift-rtc.ts` (#682)
- `packages/plugin/src/workspace-bridge.ts` (#842)
- `packages/plugin/src/workspace-git.ts` (#859)
- `packages/plugin/src/workspace-path-guard.ts` (#856)
- `packages/plugin/src/workspace-turn-diff.ts` (#859)
- `packages/plugin/src/workspace-upload.ts` (#856)
- `packages/protocol/src/base64.ts` (#857)
- `packages/protocol/src/index.ts` (#857, #779, #747)
- `packages/protocol/src/wire-json.ts` (#857)
- `packages/webrtc/src/adaptive-transport.ts` (#856)
- `packages/webrtc/src/control-lease.ts` (#856)
- `packages/webrtc/src/index.ts` (#770)
- `packages/webrtc/src/rtc-chunking.ts` (#857)
- `packages/webrtc/src/serial-send.ts` (#770)
- `packages/webrtc/src/websocket-backpressure.ts` (#770)
- `scripts/check-pbt-traceability.mjs` (#862)
- `scripts/check-repository-contracts.d.mts` (#862)
- `scripts/e2e/compat-matrix.ts` (#854)
- `scripts/e2e/compat-peer.ts` (#854)
- `scripts/formal-verify.mjs` (#862)
- `scripts/install.sh` (#772)
- `scripts/pbt.d.mts` (#862)
- `scripts/pbt.mjs` (#862)
- `scripts/verify-install-migration.sh` (#772)

## Recent Open Upstream Issues (Top 30)

- #873: [Bug]: ACP 与 AGY (Antigravity) 在移动端 App 使用体验现状问题梳理 [area: host, area: plugins, area: ui, bug, platform: android, platform: ios]
- #872: [Bug] PeerConnection 关闭后 WebRTC 线程不释放：Linux 下线程数随重连单调增长，需定期重启 Host [area: connection, area: host, bug, compatibility, performance, status: upstream]
- #871: [Bug]: HarmonyOS PC (HMFS)：凭据锁硬链接被 EPERM 拒绝、私钥 0600 校验无法满足，Remote 无法初始化 [area: host, bug, compatibility]
- #865: [Feature]: @dsh-remote/webrtc这个包能发布出来吗 [area: connection, enhancement]
- #864: [Bug] 崩溃/断电后凭据文件被零填充：atomicWritePrivate 在 rename 前缺少 fsync [area: host, bug]
- #853: [Bug]: UI issue in long chat [area: ui, bug, platform: android]
- #850: [Feature]: 为 remote_* 工具补充模型选择能力（remote_list_models / remote_select_model） [area: host, area: plugins, enhancement]
- #836: [Bug] 仅能经 HTTP 代理出网的 Linux / 容器环境：Host 控制连接（ws）不使用 HTTPS_PROXY，设备永久离线（0.6.9） [area: connection, area: host, bug, compatibility]
- #832: [Bug] 移动端 ask_user_question 卡片：「提交回答」很难点中——待答卡片被挤进 400pt 嵌套滚动区 [area: ui, bug, platform: android, platform: ios]
- #831: bundle-in-use 使已启用 bundle 的更新必然失败：remove 被拒、错误不可操作、无诊断 [area: host, area: plugins, bug, compatibility, status: upstream]
- #830: [Bug]: remote_* 工具无法操作 Codex 工作区：backend=codex 被输入校验拒绝（Invalid input），与 remote_list_workspaces 的返回矛盾 [area: host, area: plugins, bug, compatibility]
- #829: [Bug]: Windows 上 Store（MSIX）安装的 Codex 探测不到，Codex 域一直 CODEX_BINARY_UNAVAILABLE [area: host, area: plugins, bug, compatibility]
- #827: [Bug]: [Android][0.6.9] 拍照返回后提示重新连接，刚拍的照片从输入框丢失（主机侧观测到 7 次 CONNECTION_REPLACED） [area: connection, area: ui, bug, compatibility, platform: android]
- #826: [Bug][v0.6.9] Host↔Server 控制连接心跳精确 3×25s 超时（silentMs 75014~75019），credential_refresh 重试把恢复拖到 196 秒 [area: connection, area: host, bug, performance]
- #817: [Bug]: 官方托管服务端（有 TURN）下，客户端约 5s 即回落中继（短于下发的 8s 预算），且 TURN 尝试无日志痕迹 [area: connection, area: host, bug, compatibility, enhancement, platform: android, status: upstream]
- #812: [Bug]: Windows 局域网(LAN)传输断开后不会自动重连，必须手动点击 [area: connection, area: host, bug, status: needs-info]
- #791: App 端 UI 适配 DS-Bot 0.4.5+/0.4.6：busy 排队/插话、委派状态与等待时间戳 [area: plugins, area: ui, compatibility, enhancement, platform: android, platform: ios]
- #789: [Proposal] 评估将 Pi 后端指向 @openma/pi-acp（进程内 SDK、fork/delegation、完整历史回放）——邀请讨论 [area: host, area: plugins, compatibility, enhancement]
- #783: [Feature]: Web 端可配置 Enter 发送 / Shift+Enter 换行，并增加 Enter 换行、Ctrl+Enter 换行等选项 [area: ui, enhancement, platform: web]
- #782: [Feature]: Web 端应显示当前会话运行模式（PTC / 标准等），避免 MCP 上下文占用失控 [area: ui, enhancement, platform: web]
- #781: [Feature]: 是否考虑引入跨端模型借出 / 借用功能（已在我自己的fork上实现） [area: connection, area: host, area: plugins, enhancement]
- #769: [Feature]: 远程通信与 Relay 传输系统性优化建议（会话分页增量、优先级队列、二进制压缩协议与多网卡直连治理） [area: connection, area: host, area: server, compatibility, enhancement, performance, platform: android, platform: ios, platform: web]
- #768: [Bug]: DSH harness 主链路转发 session/list 未过滤 archivedSessionIds，已归档会话仍全量下发（关联 #766） [area: connection, area: host, bug, compatibility, performance, platform: android]
- #766: [Bug]: 会话数较多（~1290条）时，Relay 建连并发 4 次全量 session/list 触发背压/断流，导致 Relay 始终无法发送消息（LAN 正常） [area: connection, area: host, area: server, bug, compatibility, performance, platform: android]
- #758: composer inline/stacked 闸门在 #744 之后仍遗留的问题 [area: ui, bug, platform: android, platform: ios]
- #752: [Bug]: 测试治理：清理无效与重复测试，补齐 CI 测试入口 [area: ui, bug, enhancement, platform: android, platform: ios]
- #739: [Bug]: 事件序列模型失效 [area: connection, area: host, area: ui, bug, compatibility, platform: android]
- #698: [Bug][Android] 切后台/息屏即断：WebRTC 数据通道被系统冻结，主机侧确认为对端主动关闭（821 次全为 WebRTC data channel closed.） [area: connection, bug, platform: android, status: needs-info]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
