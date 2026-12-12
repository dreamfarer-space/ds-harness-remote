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
| `.github/workflows` | #772 |
| `apps/harmony` | #810 |
| `apps/server/src` | #856 |
| `fixtures/pbt-traceability.json` | #862 |
| `packages/app-core/src/lib` | #858 |
| `packages/app-core/src/screens` | #912, #858, #747 |
| `packages/app-core/src/services` | #858, #856, #747 |
| `packages/app-core/src/state` | #858, #747 |
| `packages/client-core/src` | #911, #861, #856, #770, #747 |
| `packages/crypto/src` | #857 |
| `packages/plugin/src` | #918, #915, #913, #909, #901, #899, #861, #859, #856, #778, #776, #770, #747, #682 |
| `packages/plugin/src/acp` | #859, #747 |
| `packages/plugin/src/client` | #861, #778 |
| `packages/plugin/src/codex` | #914 |
| `packages/plugin/src/hostc` | #910 |
| `packages/plugin/src/rpc-router` | #918 |
| `packages/protocol/src` | #857, #747 |
| `packages/webrtc/src` | #857, #856, #770 |
| `scripts/check-pbt-traceability.mjs` | #862 |
| `scripts/check-repository-contracts.d.mts` | #862 |
| `scripts/e2e` | #854 |
| `scripts/formal-verify.mjs` | #862 |
| `scripts/install.sh` | #772 |
| `scripts/pbt.d.mts` | #862 |
| `scripts/pbt.mjs` | #862 |
| `scripts/verify-install-migration.sh` | #772 |

## Active Upstream Open PRs (24)

### #918: fix(plugin): 支持官方推荐卡决定并补齐 Core 0.3 远程会话接口
- Author: `@KouzakiUmi` | Draft: yes | Branch: `codex/core03-remote-actions`
- Touched files: `docs/protocol.md`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/rpc-router/transport-describe.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`, `packages/plugin/tests/multi-client-runtime.test.ts`

### #915: fix(plugin): harden pipe terminal lifecycle and reap exited terminals
- Author: `@dreamfarer-space` | Branch: `upstream/fix-pipe-terminal-lifecycle-reaping`
- Touched files: `packages/plugin/src/remote-terminal-controller.ts`, `packages/plugin/src/remote-terminal-provider.ts`, `packages/plugin/tests/remote-terminal-controller.test.ts`

### #914: fix(plugin): enforce workspace-path-guard across Codex workspace authority
- Author: `@dreamfarer-space` | Branch: `upstream/fix-codex-workspace-path-guard`
- Touched files: `packages/plugin/src/codex/rpc-handlers.ts`, `packages/plugin/src/codex/workspace-authority.ts`, `packages/plugin/tests/codex-domain.test.ts`, `packages/plugin/tests/codex-subsystems.test.ts`

### #913: perf(plugin): density-guided terminal snapshot sizing and O(1) follower queue
- Author: `@dreamfarer-space` | Branch: `upstream/perf-terminal-snapshot-follower-queue`
- Touched files: `packages/plugin/src/remote-terminal-controller.ts`, `packages/plugin/tests/remote-terminal-controller.test.ts`

### #912: refactor(app-core): split host-sessions-drawer into feature folder behind stable facade
- Author: `@dreamfarer-space` | Branch: `upstream/split-host-sessions-drawer`
- Touched files: `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/src/screens/host-sessions-drawer/drawer-chrome.tsx`, `packages/app-core/src/screens/host-sessions-drawer/drawer-modals.tsx`, `packages/app-core/src/screens/host-sessions-drawer/drawer-sections.ts`, `packages/app-core/src/screens/host-sessions-drawer/harness-picker-modal.tsx`, `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx`, `packages/app-core/src/screens/host-sessions-drawer/rename-session-modal.tsx`, `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx`, `packages/app-core/src/screens/host-sessions-drawer/styles.ts`, `packages/app-core/src/screens/host-sessions-drawer/types.ts`, `packages/app-core/src/screens/host-sessions-drawer/use-drawer-drag-reorder.ts`, `packages/app-core/src/screens/host-sessions-drawer/use-drawer-overlay-motion.ts`, `packages/app-core/src/screens/host-sessions-drawer/use-drawer-overlays.ts`, `packages/app-core/src/screens/host-sessions-drawer/use-drawer-preferences.ts`, `packages/app-core/src/screens/host-sessions-drawer/use-drawer-store.ts`, _(+3 more)_

### #911: fix(client-core): guard WebRTC leg liveness before outbound switchover
- Author: `@dreamfarer-space` | Branch: `upstream/guard-webrtc-leg-liveness-before-switchover`
- Touched files: `packages/client-core/src/transport-upgrader.ts`, `packages/client-core/tests/transport-upgrader.test.ts`

### #910: fix(plugin): enforce hostc HTTP stream flow control and framing
- Author: `@dreamfarer-space` | Branch: `upstream/fix-hostc-stream-flow-control`
- Touched files: `packages/plugin/src/hostc/connection.ts`, `packages/plugin/src/hostc/streams.ts`, `packages/plugin/tests/dsh-web-host.test.ts`

### #909: fix(plugin): re-verify peer trust after disconnect and serialize revoke in ConnectionController
- Author: `@dreamfarer-space` | Branch: `upstream/fix-connection-controller-revoke-race`
- Touched files: `packages/plugin/src/connection-controller.ts`, `packages/plugin/tests/connection-controller.test.ts`

### #901: fix(compat): 兼容 Harness 1.x 的 workspace 初始化请求
- Author: `@Aa728848` | Branch: `fix/harness-1x-workspace-init`
- Touched files: `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`

### #899: fix(plugin): sanitize client WebRTC diagnostics
- Author: `@luojiyin1987` | Branch: `fix/client-webrtc-diagnostics`
- Touched files: `packages/plugin/src/client-connection.ts`, `packages/plugin/src/client-runtime-contract.ts`, `packages/plugin/tests/client-webrtc-log.test.ts`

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

### #810: fix(harmony): inline host-local images, background notifications, in-app file links
- Author: `@chengxuyuanXie` | Branch: `fix/harmony-inline-images-notifications`
- Touched files: `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets`, `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`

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

### #747: fix(acp): 补齐 ACP 事件序列与历史水位线模型，修复长会话重放重复、运行态卡死与滚动下拽
- Author: `@vccddd` | Branch: `agent/issue-739-bug`
- Touched files: `docs/protocol.md`, `packages/app-core/src/screens/chat/use-chat-scroll.ts`, `packages/app-core/src/services/cursor.ts`, `packages/app-core/src/state/acp-backend-helpers.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-event-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/tests/cursor-frame.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/app-core/tests/use-chat-scroll-tail.test.ts`, `packages/client-core/src/acp-client.ts`, `packages/client-core/tests/acp-client.test.ts`, `packages/plugin/src/acp/gateway.ts`, _(+11 more)_

### #682: fix(plugin): 隔离普通 Node Host 原生 WebRTC 到子进程并在崩溃时回退 werift
- Author: `@vccddd` | Branch: `agent/issue-594-bug-musl-aarch64-wrtc-peerconnection`
- Touched files: `README.ja.md`, `README.md`, `README.zh.md`, `docs/network.md`, `packages/plugin/src/native-rtc-helper.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/werift-rtc.ts`, `packages/plugin/tests/native-rtc-node-probe.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/plugin/tests/werift-rtc.test.ts`

## Hot-Zone Source Files (114)

- `.github/workflows/ci.yml` (#772)
- `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets` (#810)
- `apps/harmony/entry/src/main/ets/net/HarnessClient.ets` (#810)
- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#810)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#810)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#810)
- `apps/server/src/gateway.ts` (#856)
- `apps/server/src/server.ts` (#856)
- `apps/server/src/store.ts` (#856)
- `fixtures/pbt-traceability.json` (#862)
- `packages/app-core/src/lib/workspace-tree.ts` (#858)
- `packages/app-core/src/screens/chat/chat-search.ts` (#858)
- `packages/app-core/src/screens/chat/use-chat-scroll.ts` (#747)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-chrome.tsx` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-modals.tsx` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-sections.ts` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/harness-picker-modal.tsx` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/rename-session-modal.tsx` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-drag-reorder.ts` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-overlay-motion.ts` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-overlays.ts` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-preferences.ts` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-store.ts` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/view-config-popover.tsx` (#912)
- `packages/app-core/src/screens/host-sessions-drawer/workspace-section-chrome.tsx` (#912)
- `packages/app-core/src/services/cursor.ts` (#858, #747)
- `packages/app-core/src/services/native-chacha-poly.ts` (#856)
- `packages/app-core/src/state/acp-backend-helpers.ts` (#747)
- `packages/app-core/src/state/connection-actions.ts` (#747)
- `packages/app-core/src/state/event-reducer.ts` (#858)
- `packages/app-core/src/state/session-actions.ts` (#747)
- `packages/app-core/src/state/session-event-actions.ts` (#747)
- `packages/app-core/src/state/session-runtime.ts` (#858, #747)
- `packages/app-core/src/state/store-state.ts` (#747)
- `packages/client-core/src/acp-client.ts` (#861, #747)
- `packages/client-core/src/chunked-transfer.ts` (#861)
- `packages/client-core/src/codex-client.ts` (#861)
- `packages/client-core/src/harness-alpha-client.ts` (#856, #770)
- `packages/client-core/src/transport-upgrader.ts` (#911)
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
- `packages/plugin/src/acp/virtual-live.ts` (#747)
- `packages/plugin/src/client-capabilities.ts` (#747)
- `packages/plugin/src/client-connection.ts` (#899)
- `packages/plugin/src/client-runtime-contract.ts` (#899, #747)
- `packages/plugin/src/client-runtime.ts` (#747)
- `packages/plugin/src/client.ts` (#778)
- `packages/plugin/src/client/control-channel.ts` (#778)
- `packages/plugin/src/client/oauth-qr.ts` (#861)
- `packages/plugin/src/client/settings.ts` (#861)
- `packages/plugin/src/client/workspaces.ts` (#861)
- `packages/plugin/src/codex/rpc-handlers.ts` (#914)
- `packages/plugin/src/codex/workspace-authority.ts` (#914)
- `packages/plugin/src/connection-controller.ts` (#909)
- `packages/plugin/src/control-route.ts` (#856, #778)
- `packages/plugin/src/harness-remote-bridge.ts` (#918, #901, #856, #770)
- `packages/plugin/src/host-pairing.ts` (#856)
- `packages/plugin/src/hostc/connection.ts` (#910)
- `packages/plugin/src/hostc/streams.ts` (#910)
- `packages/plugin/src/index.ts` (#778)
- `packages/plugin/src/loopback-host.ts` (#856)
- `packages/plugin/src/native-rtc-helper.ts` (#682)
- `packages/plugin/src/remote-directory-browser.ts` (#856)
- `packages/plugin/src/remote-file-download.ts` (#856)
- `packages/plugin/src/remote-session-tools.ts` (#776)
- `packages/plugin/src/remote-terminal-controller.ts` (#915, #913)
- `packages/plugin/src/remote-terminal-provider.ts` (#915)
- `packages/plugin/src/remote-tools.ts` (#776)
- `packages/plugin/src/rpc-router/transport-describe.ts` (#918)
- `packages/plugin/src/server-connection.ts` (#856, #770, #682)
- `packages/plugin/src/server-credentials.ts` (#856)
- `packages/plugin/src/service.ts` (#770, #747)
- `packages/plugin/src/session-list-cache.ts` (#770)
- `packages/plugin/src/virtual-peer-transfer.ts` (#861)
- `packages/plugin/src/werift-rtc.ts` (#682)
- `packages/plugin/src/workspace-git.ts` (#859)
- `packages/plugin/src/workspace-path-guard.ts` (#856)
- `packages/plugin/src/workspace-turn-diff.ts` (#859)
- `packages/plugin/src/workspace-upload.ts` (#856)
- `packages/protocol/src/base64.ts` (#857)
- `packages/protocol/src/index.ts` (#857, #747)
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

- #917: [Bug] Harness Remote 能读取官方插件推荐卡，但无法提交决定，Core 0.3 的几组会话接口也未转发 [area: host, area: plugins, bug, compatibility]
- #916: bug(app): 未操作分叉却出现 session/fork，桌面端会话被整段复制 [area: host, compatibility, question, status: upstream]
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
- #812: [Bug]: Windows 局域网(LAN)传输断开后不会自动重连，必须手动点击 [area: connection, area: host, bug, compatibility, status: upstream]
- #789: [Proposal] 评估将 Pi 后端指向 @openma/pi-acp（进程内 SDK、fork/delegation、完整历史回放）——邀请讨论 [area: host, area: plugins, compatibility, enhancement]
- #783: [Feature]: Web 端可配置 Enter 发送 / Shift+Enter 换行，并增加 Enter 换行、Ctrl+Enter 换行等选项 [area: ui, enhancement, platform: web]
- #782: [Feature]: Web 端应显示当前会话运行模式（PTC / 标准等），避免 MCP 上下文占用失控 [area: ui, enhancement, platform: web]
- #781: [Feature]: 是否考虑引入跨端模型借出 / 借用功能（已在我自己的fork上实现） [area: connection, area: host, area: plugins, enhancement]
- #769: [Feature]: 远程通信与 Relay 传输系统性优化建议（会话分页增量、优先级队列、二进制压缩协议与多网卡直连治理） [area: connection, area: host, area: server, compatibility, enhancement, performance, platform: android, platform: ios, platform: web]
- #766: [Bug]: 会话数较多（~1290条）时，Relay 建连并发 4 次全量 session/list 触发背压/断流，导致 Relay 始终无法发送消息（LAN 正常） [area: connection, area: host, area: server, bug, compatibility, performance, platform: android]
- #739: [Bug]: 事件序列模型失效 [area: connection, area: host, area: ui, bug, compatibility, platform: android]
- #736: [Bug][Android] 回复中的段落/列表项无法跨块选择，只能一段一段复制（RN 选区绑定单个 Text；电脑端正常） [area: ui, bug, enhancement, platform: android, platform: ios]
- #698: [Bug][Android] 切后台/息屏即断：WebRTC 数据通道被系统冻结，主机侧确认为对端主动关闭（821 次全为 WebRTC data channel closed.） [area: connection, bug, platform: android, status: needs-info]
- #666: [Bug]: DSH Go移动端扫码授权失败 [area: connection, area: host, bug, compatibility, platform: android, status: needs-info]
- #587: [Bug] Host-side session/message & session/list RPC loses target fields → zod error, while session/read with identical target works [area: host, bug]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
