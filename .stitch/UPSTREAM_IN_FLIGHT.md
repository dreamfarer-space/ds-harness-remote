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
| `.github/workflows` | #1285 |
| `apps/harmony` | #1152 |
| `apps/server/src` | #1314, #1307, #1237 |
| `apps/server/web` | #1307, #1237 |
| `package.json` | #1339 |
| `packages/app-core` | #1174 |
| `packages/app-core/src` | #1174 |
| `packages/app-core/src/app` | #1174 |
| `packages/app-core/src/lib` | #1174 |
| `packages/app-core/src/locales` | #1196, #1174 |
| `packages/app-core/src/screens` | #1333, #1332, #1196, #1174, #1152 |
| `packages/app-core/src/services` | #1342, #1299, #1174, #1152 |
| `packages/app-core/src/state` | #1316, #1196, #1174, #1152 |
| `packages/app-core/src/ui` | #1333, #1196 |
| `packages/client-core/src` | #1335, #1152 |
| `packages/crypto/src` | #1308 |
| `packages/plugin/src` | #1341, #1338, #1337, #1335, #1324, #1322, #1321, #1319, #1318, #1315, #1301, #1290, #1285, #1237, #1152 |
| `packages/plugin/src/acp` | #1320, #1303, #1299, #1296 |
| `packages/plugin/src/attention-tracker` | #1344 |
| `packages/plugin/src/client` | #1285, #1237 |
| `packages/plugin/src/hive` | #1326, #1152 |
| `packages/plugin/src/rpc-router` | #1324 |
| `packages/plugin/src/workspace-git` | #1318 |
| `packages/protocol` | #1335, #1324, #1285 |
| `packages/protocol/src` | #1335, #1324, #1285 |
| `packages/webrtc/src` | #1152 |
| `relayserver/.dockerignore` | #1285 |
| `relayserver/Dockerfile` | #1285 |
| `relayserver/main.js` | #1285 |
| `relayserver/package-lock.json` | #1285 |
| `relayserver/package.json` | #1285 |
| `relayserver/server.js` | #1285 |
| `scripts/verify-cordis-patch.mjs` | #1339 |
| `scripts/verify-dsh-plugin.mjs` | #1339 |

## Active Upstream Open PRs (31)

### #1344: fix(plugin): keep emoji whole in attention titles and summaries
- Author: `@pgqihere` | Branch: `fix/attention-text-surrogate`
- Touched files: `packages/plugin/src/attention-tracker/helpers.ts`, `packages/plugin/tests/attention-tracker.test.ts`

### #1342: perf(app-core): 同一连接复用已确认的历史读取设置
- Author: `@ltmroberthk915` | Branch: `perf/history-config-per-connection`
- Touched files: `docs/protocol.md`, `packages/app-core/src/services/connection.ts`, `packages/app-core/tests/connection.test.ts`

### #1341: fix(plugin): keep emoji whole when a group round reply is shortened
- Author: `@kstanghere` | Branch: `fix/bot-round-reply-surrogate`
- Touched files: `packages/plugin/src/compact-bot-round.ts`, `packages/plugin/tests/compact-bot-round.test.ts`

### #1339: test(plugin): 核对 npm 与 GitHub 安装补丁的 Host 标识和包名
- Author: `@ltmroberthk915` | Branch: `fix/npm-patch-identity`
- Touched files: `package.json`, `scripts/check-repository-contracts.test.mjs`, `scripts/verify-cordis-patch.mjs`, `scripts/verify-dsh-plugin.mjs`

### #1338: fix(plugin): support explicit Host-granted Timeline edit forwarding over Remote (#1167)
- Author: `@luojiyin1987` | Branch: `fix/timeline-edit-explicit-grant`
- Touched files: `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/plugin/src/plugin-http-policy.ts`, `packages/plugin/src/plugin-http.ts`, `packages/plugin/src/remote-rpc-plugins.ts`, `packages/plugin/tests/plugin-http.test.ts`

### #1337: fix(plugin): keep emoji whole when compact history cuts tool output
- Author: `@pgqihere` | Branch: `fix/compact-preview-surrogate`
- Touched files: `packages/plugin/src/compact-history.ts`, `packages/plugin/tests/compact-history.test.ts`

### #1335: fix(plugin): 会话目录超限时支持按已登记工作区取回摘要并标记截断
- Author: `@ltmroberthk915` | Branch: `fix/scoped-catalog-1323`
- Touched files: `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/client-core/src/harness-alpha-client.ts`, `packages/client-core/src/remote-gateway.ts`, `packages/client-core/tests/client-core.test.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/service.ts`, `packages/plugin/src/session-list-cache.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`, `packages/plugin/tests/multi-client-runtime.test.ts`, `packages/plugin/tests/session-list-cache.test.ts`, `packages/protocol/fixtures/protocol/v1/negotiation/capabilities.json`, `packages/protocol/src/index.ts`, `packages/protocol/tests/error-codes.test.ts`

### #1333: refactor(app-core): 统一手机和平板设置一级目录，保留宽屏导航与选中反馈
- Author: `@gcnyin` | Branch: `refactor/settings-index-adaptive`
- Touched files: `docs/design/DESIGN.md`, `packages/app-core/src/screens/bot/browser-pane.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings/overlays.tsx`, `packages/app-core/src/screens/bot/folder-picker-modal.tsx`, `packages/app-core/src/screens/bot/profile-sections.tsx`, `packages/app-core/src/screens/settings-screen.tsx`, `packages/app-core/src/screens/settings/settings-index.tsx`, `packages/app-core/src/ui/components.tsx`

### #1332: fix(app-core): wait for the iOS bot menu to dismiss before opening attachment pickers
- Author: `@RamiNoodle733` | Branch: `fix/bot-picker-dismissal`
- Touched files: `packages/app-core/src/screens/bot/reference-chat-modal.tsx`, `packages/app-core/tests/bot-ios-session-switch.test.ts`

### #1326: fix(plugin): 提示 Go 在发起本轮的客户端停止只读跟随中的回复
- Author: `@ltmroberthk915` | Branch: `fix/go-readonly-cancel-hint-0102`
- Touched files: `docs/protocol.md`, `packages/plugin/src/hive/codex-observers.ts`, `packages/plugin/src/hive/host-dispatch.ts`, `packages/plugin/tests/go-desktop-status.test.ts`, `packages/plugin/tests/hive-codex-observers.test.ts`

### #1324: perf(plugin): Relay 按客户端请求精简会话目录投影
- Author: `@ltmroberthk915` | Branch: `perf/go-relay-catalogue-0102`
- Touched files: `docs/protocol.md`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/rpc-router/transport-describe.ts`, `packages/plugin/src/session-list-cache.ts`, `packages/plugin/tests/compact-session-list.test.ts`, `packages/protocol/fixtures/protocol/v1/negotiation/capabilities.json`, `packages/protocol/src/index.ts`, `packages/protocol/tests/error-codes.test.ts`

### #1322: feat(plugin): expose agent-opened terminals read-only over Remote (#1272)
- Author: `@karlmoriaty` | Branch: `feat/agent-terminal-readonly`
- Touched files: `docs/protocol.md`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/terminal-carrier-compat.ts`, `packages/plugin/src/terminal-policy.ts`, `packages/plugin/tests/terminal-carrier-compat.test.ts`

### #1321: fix(plugin): sync channel mode when Host resolves LAN path (#1269)
- Author: `@karlmoriaty` | Branch: `fix/lan-mode-sync-after-rtc-open`
- Touched files: `packages/plugin/src/server-connection.ts`, `packages/plugin/tests/server-connection.test.ts`

### #1320: refactor(plugin): 按事件类型拆分 ACP 会话更新并复用快照投影逻辑
- Author: `@dreamfarer-space` | Branch: `upstream/split-acp-live-projection`
- Touched files: `packages/plugin/src/acp/virtual-live.ts`, `packages/plugin/tests/acp-pi-projection.test.ts`, `packages/plugin/tests/acp-virtual-subsystems.test.ts`

### #1319: refactor(plugin): 拆分 HarnessRemoteBridge 工作区校验与 RPC 路由
- Author: `@dreamfarer-space` | Branch: `upstream/split-harness-remote-bridge`
- Touched files: `packages/plugin/src/harness-remote-bridge-helpers.ts`, `packages/plugin/src/harness-remote-bridge-rpc.ts`, `packages/plugin/src/harness-remote-bridge-workspace-guard.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`

### #1318: refactor(plugin): 拆分 workspace-git 并保留统一的进程执行入口
- Author: `@dreamfarer-space` | Branch: `upstream/split-workspace-git`
- Touched files: `packages/plugin/src/workspace-git.ts`, `packages/plugin/src/workspace-git/diff.ts`, `packages/plugin/src/workspace-git/parsers.ts`, `packages/plugin/src/workspace-git/security.ts`, `packages/plugin/src/workspace-git/untracked.ts`, `packages/plugin/tests/workspace-git.test.ts`

### #1316: fix(app-core): 防止过期的定时任务列表覆盖已确认的增删改
- Author: `@dreamfarer-space` | Branch: `upstream/fix-schedule-mutation-order`
- Touched files: `packages/app-core/src/state/schedule-actions.ts`, `packages/app-core/tests/automation-tasks.test.ts`

### #1315: perf(plugin): coalesce concurrent plugin route status probes (#1284)
- Author: `@karlmoriaty` | Branch: `fix/plugin-route-status-coalesce`
- Touched files: `packages/plugin/src/plugin-route-client.ts`, `packages/plugin/tests/plugin-route-client.test.ts`

### #1314: fix(server): report MEMBERSHIP_REQUIRED for revoked target devices (#1100)
- Author: `@karlmoriaty` | Branch: `fix/revoked-device-presence-membership`
- Touched files: `apps/server/src/server.ts`, `apps/server/tests/server.test.ts`

### #1308: perf(crypto): 减少 Node.js ChaChaPoly 的整帧复制和 IV 缓冲区分配
- Author: `@dreamfarer-space` | Branch: `upstream/node-chachapoly-direct-output`
- Touched files: `packages/crypto/src/node-chacha-poly.ts`, `packages/crypto/src/noise.ts`, `packages/crypto/tests/node-chacha-poly.test.ts`

### #1307: fix(server): 统一设备改名的 UTF-8 字节限制并严格解析 Control WebSocket 帧
- Author: `@dreamfarer-space` | Branch: `upstream/server-rename-control-validation`
- Touched files: `apps/server/src/gateway.ts`, `apps/server/src/server.ts`, `apps/server/src/store.ts`, `apps/server/tests/refresh-recovery.test.ts`, `apps/server/tests/server.test.ts`, `apps/server/web/src/DevicesPage.tsx`

### #1303: 重构 packages/plugin/src/acp/gateway.ts 为声明式 RPC 路由与无状态领域模块
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-acp-gateway-rpc-router`
- Touched files: `packages/plugin/src/acp/gateway.ts`, `packages/plugin/src/acp/gateway/catalog-history-handlers.ts`, `packages/plugin/src/acp/gateway/helpers.ts`, `packages/plugin/src/acp/gateway/inbound-approvals.ts`, `packages/plugin/src/acp/gateway/lifecycle.ts`, `packages/plugin/src/acp/gateway/rpc-router.ts`, `packages/plugin/src/acp/gateway/session-prompt-handlers.ts`, `packages/plugin/src/acp/gateway/types.ts`, `packages/plugin/src/acp/gateway/workspace-handlers.ts`

### #1301: refactor(plugin): 按运行时域拆出 ClientModeRuntime 协作模块并保留稳定门面
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-client-runtime-collaborators`
- Touched files: `packages/plugin/src/client-auth-enrollment.ts`, `packages/plugin/src/client-connection-pool.ts`, `packages/plugin/src/client-model-share-transport.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client-workspace-session.ts`, `packages/plugin/tests/client-connection-pool.test.ts`

### #1299: refactor(types): 以显式边界类型替换 32 处 any 注解
- Author: `@dreamfarer-space` | Branch: `upstream/replace-any-with-explicit-boundary-types`
- Touched files: `packages/app-core/src/services/browse-tracking.ts`, `packages/app-core/tests/live-task-notification.test.ts`, `packages/plugin/src/acp/adapters/isolated-process.ts`, `packages/plugin/src/acp/pi-tool-result.ts`, `packages/plugin/tests/pi-tool-result.test.ts`

### #1296: refactor(plugin): 提取可组合的 ACP 历史读取器池与进程生命周期辅助模块
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-acp-history-pool-lifecycle`
- Touched files: `packages/plugin/src/acp/adapters/antigravity-process.ts`, `packages/plugin/src/acp/adapters/claude-process.ts`, `packages/plugin/src/acp/adapters/cursor-process.ts`, `packages/plugin/src/acp/adapters/history-reader-pool.ts`, `packages/plugin/src/acp/adapters/isolated-process.ts`, `packages/plugin/src/acp/adapters/opencode-process.ts`, `packages/plugin/src/acp/adapters/process-lifecycle.ts`, `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts`, `packages/plugin/tests/acp-copilot-process.test.ts`, `packages/plugin/tests/acp-history-reader-pool.test.ts`, `packages/plugin/tests/acp-opencode-process.test.ts`

### #1290: fix(plugin): log upgraded RTC close reasons and ICE diagnostics (#1276)
- Author: `@karlmoriaty` | Branch: `fix/relay-rtc-close-diagnostics`
- Touched files: `packages/plugin/src/ice-servers.ts`, `packages/plugin/src/rpc-router.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/tests/ice-servers.test.ts`, `packages/plugin/tests/rpc-router.test.ts`, `packages/plugin/tests/server-connection.test.ts`

### #1285: feat: 支持在 Remote Host 配置自用中继服务器
- Author: `@liguobao` | Branch: `feat/independent-relay-1166`
- Touched files: `.github/workflows/ci.yml`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime-contract.ts`, `packages/plugin/src/client/relay-settings.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/control-runtime.ts`, `packages/plugin/src/identity-store.ts`, `packages/plugin/src/independent-relay.ts`, `packages/plugin/src/relay-settings.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/service.ts`, _(+13 more)_

### #1237: fix(remote): handle hosts page navigation and clarify local host status
- Author: `@0047ol` | Branch: `fix/workbench-hosts-1231`
- Touched files: `apps/server/src/hosts-navigation.ts`, `apps/server/src/server.ts`, `apps/server/tests/device-route.test.ts`, `apps/server/tests/hosts-navigation.test.ts`, `apps/server/web/src/device-route.ts`, `apps/server/web/src/main.tsx`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/tests/workspaces-empty-state.test.ts`

### #1196: feat(app-core): 重构会话导航页布局与底部新建/搜索悬浮栏
- Author: `@dreamfarer-space` | Branch: `feat/redesign-session-nav-drawer`
- Touched files: `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/i18n.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/vi-VN.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/composer.tsx`, _(+25 more)_

### #1174: feat(app-core): 支持多Server配置和切换
- Author: `@canghai666x` | Branch: `feat/multi-server-profiles`
- Touched files: `packages/app-core/App.tsx`, `packages/app-core/src/app/root-overlays.tsx`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/lib/server-url.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, _(+23 more)_

### #1152: perf(plugin): 中继重连时优先发送会话首屏与上翻历史
- Author: `@ltmroberthk915` | Branch: `fix/go-relay-recovery`
- Touched files: `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`, `apps/harmony/tests/connect-attempt.test.ts`, `docs/protocol.md`, `packages/app-core/src/screens/session-tools-error.ts`, `packages/app-core/src/services/message-actions.ts`, `packages/app-core/src/state/account-effects.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/tests/fast-browse.test.ts`, `packages/app-core/tests/handoff.test.ts`, `packages/app-core/tests/message-actions.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/app-core/tests/unified-diff.test.ts`, _(+15 more)_

## Hot-Zone Source Files (161)

- `.github/workflows/ci.yml` (#1285)
- `apps/harmony/entry/src/main/ets/net/HarnessClient.ets` (#1152)
- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#1152)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#1152)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#1152)
- `apps/server/src/gateway.ts` (#1307)
- `apps/server/src/hosts-navigation.ts` (#1237)
- `apps/server/src/server.ts` (#1314, #1307, #1237)
- `apps/server/src/store.ts` (#1307)
- `apps/server/web/src/device-route.ts` (#1237)
- `apps/server/web/src/DevicesPage.tsx` (#1307)
- `apps/server/web/src/main.tsx` (#1237)
- `package.json` (#1339)
- `packages/app-core/App.tsx` (#1174)
- `packages/app-core/src/app/root-overlays.tsx` (#1174)
- `packages/app-core/src/app/route-screen-renderer.tsx` (#1174)
- `packages/app-core/src/lib/navigation.ts` (#1174)
- `packages/app-core/src/lib/server-url.ts` (#1174)
- `packages/app-core/src/locales/de-DE.ts` (#1196, #1174)
- `packages/app-core/src/locales/en-US.ts` (#1196, #1174)
- `packages/app-core/src/locales/es-ES.ts` (#1196, #1174)
- `packages/app-core/src/locales/fr-FR.ts` (#1196, #1174)
- `packages/app-core/src/locales/i18n.ts` (#1196)
- `packages/app-core/src/locales/ja-JP.ts` (#1196, #1174)
- `packages/app-core/src/locales/pt-BR.ts` (#1196, #1174)
- `packages/app-core/src/locales/ru-RU.ts` (#1196, #1174)
- `packages/app-core/src/locales/uk-UA.ts` (#1196, #1174)
- `packages/app-core/src/locales/vi-VN.ts` (#1196)
- `packages/app-core/src/locales/zh-CN.ts` (#1196, #1174)
- `packages/app-core/src/locales/zh-TW.ts` (#1196, #1174)
- `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx` (#1196)
- `packages/app-core/src/screens/bot/browser-pane.tsx` (#1333)
- `packages/app-core/src/screens/bot/ds-bot-settings/overlays.tsx` (#1333)
- `packages/app-core/src/screens/bot/folder-picker-modal.tsx` (#1333)
- `packages/app-core/src/screens/bot/profile-sections.tsx` (#1333)
- `packages/app-core/src/screens/bot/reference-chat-modal.tsx` (#1332)
- `packages/app-core/src/screens/chat-screen.tsx` (#1196, #1174)
- `packages/app-core/src/screens/chat/composer.tsx` (#1196)
- `packages/app-core/src/screens/chat/messages.tsx` (#1196)
- `packages/app-core/src/screens/chat/new-session-actions.ts` (#1196)
- `packages/app-core/src/screens/chat/new-session-chrome.tsx` (#1196)
- `packages/app-core/src/screens/chat/styles.ts` (#1196)
- `packages/app-core/src/screens/home-actions-menu.tsx` (#1174)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-chrome.tsx` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-modals.tsx` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-sections.ts` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/rename-session-modal.tsx` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-drag-reorder.ts` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-store.ts` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/view-config-popover.tsx` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/workspace-section-chrome.tsx` (#1196)
- `packages/app-core/src/screens/host-switcher-sheet.tsx` (#1174)
- `packages/app-core/src/screens/server-profiles-sheet.tsx` (#1174)
- `packages/app-core/src/screens/session-tools-error.ts` (#1152)
- `packages/app-core/src/screens/settings-screen.tsx` (#1333, #1174)
- `packages/app-core/src/screens/settings/settings-index.tsx` (#1333)
- `packages/app-core/src/screens/setup-screens.tsx` (#1174)
- `packages/app-core/src/services/browse-memory.ts` (#1174)
- `packages/app-core/src/services/browse-tracking.ts` (#1299)
- `packages/app-core/src/services/connection.ts` (#1342)
- `packages/app-core/src/services/message-actions.ts` (#1152)
- `packages/app-core/src/services/server-session-manager.ts` (#1174)
- `packages/app-core/src/services/storage.ts` (#1174)
- `packages/app-core/src/state/account-actions.ts` (#1174)
- `packages/app-core/src/state/account-effects.ts` (#1152)
- `packages/app-core/src/state/schedule-actions.ts` (#1316)
- `packages/app-core/src/state/session-actions.ts` (#1196, #1152)
- `packages/app-core/src/state/store-state.ts` (#1196, #1174)
- `packages/app-core/src/state/store.ts` (#1174)
- `packages/app-core/src/types.ts` (#1174)
- `packages/app-core/src/ui/components.tsx` (#1333)
- `packages/app-core/src/ui/themed-text-input.tsx` (#1196)
- `packages/client-core/src/harness-alpha-client.ts` (#1335, #1152)
- `packages/client-core/src/remote-gateway.ts` (#1335)
- `packages/crypto/src/node-chacha-poly.ts` (#1308)
- `packages/crypto/src/noise.ts` (#1308)
- `packages/plugin/src/acp/adapters/antigravity-process.ts` (#1296)
- `packages/plugin/src/acp/adapters/claude-process.ts` (#1296)
- `packages/plugin/src/acp/adapters/cursor-process.ts` (#1296)
- `packages/plugin/src/acp/adapters/history-reader-pool.ts` (#1296)
- `packages/plugin/src/acp/adapters/isolated-process.ts` (#1299, #1296)
- `packages/plugin/src/acp/adapters/opencode-process.ts` (#1296)
- `packages/plugin/src/acp/adapters/process-lifecycle.ts` (#1296)
- `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts` (#1296)
- `packages/plugin/src/acp/gateway.ts` (#1303)
- `packages/plugin/src/acp/gateway/catalog-history-handlers.ts` (#1303)
- `packages/plugin/src/acp/gateway/helpers.ts` (#1303)
- `packages/plugin/src/acp/gateway/inbound-approvals.ts` (#1303)
- `packages/plugin/src/acp/gateway/lifecycle.ts` (#1303)
- `packages/plugin/src/acp/gateway/rpc-router.ts` (#1303)
- `packages/plugin/src/acp/gateway/session-prompt-handlers.ts` (#1303)
- `packages/plugin/src/acp/gateway/types.ts` (#1303)
- `packages/plugin/src/acp/gateway/workspace-handlers.ts` (#1303)
- `packages/plugin/src/acp/pi-tool-result.ts` (#1299)
- `packages/plugin/src/acp/virtual-live.ts` (#1320)
- `packages/plugin/src/attention-tracker/helpers.ts` (#1344)
- `packages/plugin/src/client-auth-enrollment.ts` (#1301)
- `packages/plugin/src/client-connection-pool.ts` (#1301)
- `packages/plugin/src/client-locale.ts` (#1285, #1237)
- `packages/plugin/src/client-model-share-transport.ts` (#1301)
- `packages/plugin/src/client-runtime-contract.ts` (#1285)
- `packages/plugin/src/client-runtime.ts` (#1301)
- `packages/plugin/src/client-workspace-session.ts` (#1301)
- `packages/plugin/src/client/relay-settings.ts` (#1285)
- `packages/plugin/src/client/settings.ts` (#1285)
- `packages/plugin/src/client/shell.ts` (#1285)
- `packages/plugin/src/client/types.ts` (#1285)
- `packages/plugin/src/client/workspaces.ts` (#1237)
- `packages/plugin/src/compact-bot-round.ts` (#1341)
- `packages/plugin/src/compact-history.ts` (#1337)
- `packages/plugin/src/connection-controller.ts` (#1152)
- `packages/plugin/src/control-runtime.ts` (#1285)
- `packages/plugin/src/encoded-message.ts` (#1152)
- `packages/plugin/src/harness-remote-bridge-helpers.ts` (#1319)
- `packages/plugin/src/harness-remote-bridge-rpc.ts` (#1319)
- `packages/plugin/src/harness-remote-bridge-workspace-guard.ts` (#1319)
- `packages/plugin/src/harness-remote-bridge.ts` (#1335, #1324, #1322, #1319, #1152)
- `packages/plugin/src/hive/codex-observers.ts` (#1326)
- `packages/plugin/src/hive/feed.ts` (#1152)
- `packages/plugin/src/hive/host-dispatch.ts` (#1326)
- `packages/plugin/src/hive/host-session.ts` (#1152)
- `packages/plugin/src/hive/subscriptions.ts` (#1152)
- `packages/plugin/src/ice-servers.ts` (#1290)
- `packages/plugin/src/identity-store.ts` (#1285)
- `packages/plugin/src/independent-relay.ts` (#1285)
- `packages/plugin/src/plugin-http-policy.ts` (#1338)
- `packages/plugin/src/plugin-http.ts` (#1338)
- `packages/plugin/src/plugin-route-client.ts` (#1315)
- `packages/plugin/src/relay-session-queue.ts` (#1152)
- `packages/plugin/src/relay-settings.ts` (#1285)
- `packages/plugin/src/remote-rpc-plugins.ts` (#1338)
- `packages/plugin/src/rpc-router.ts` (#1290)
- `packages/plugin/src/rpc-router/transport-describe.ts` (#1324)
- `packages/plugin/src/server-connection.ts` (#1321, #1290, #1285, #1152)
- `packages/plugin/src/service.ts` (#1335, #1285)
- `packages/plugin/src/session-list-cache.ts` (#1335, #1324)
- `packages/plugin/src/terminal-carrier-compat.ts` (#1322)
- `packages/plugin/src/terminal-policy.ts` (#1322)
- `packages/plugin/src/types.ts` (#1152)
- `packages/plugin/src/workspace-git.ts` (#1318)
- `packages/plugin/src/workspace-git/diff.ts` (#1318)
- `packages/plugin/src/workspace-git/parsers.ts` (#1318)
- `packages/plugin/src/workspace-git/security.ts` (#1318)
- `packages/plugin/src/workspace-git/untracked.ts` (#1318)
- `packages/protocol/fixtures/protocol/v1/control/connect.json` (#1285)
- `packages/protocol/fixtures/protocol/v1/negotiation/capabilities.json` (#1335, #1324)
- `packages/protocol/src/index.ts` (#1335, #1324, #1285)
- `packages/webrtc/src/serial-send.ts` (#1152)
- `relayserver/.dockerignore` (#1285)
- `relayserver/Dockerfile` (#1285)
- `relayserver/main.js` (#1285)
- `relayserver/package-lock.json` (#1285)
- `relayserver/package.json` (#1285)
- `relayserver/server.js` (#1285)
- `scripts/verify-cordis-patch.mjs` (#1339)
- `scripts/verify-dsh-plugin.mjs` (#1339)

## Recent Open Upstream Issues (Top 30)

- #1345: [Feature]: Android 对话内看不到切换模型的设置，希望增加模型切换入口 [area: ui, enhancement, platform: android, platform: ios]
- #1343: [Bug]: attention titles and summaries can end in half an emoji [area: host, area: plugins, bug]
- #1340: [Bug]: group round replies in compact history can end in half an emoji [area: host, area: plugins, bug]
- #1336: [Bug]: compact history splits an emoji that straddles the 512-character limit [area: host, area: plugins, bug]
- #1334: [Feature]: 模型共享功能，能不能也加一个自由服务器功能，多开几个会话经常提示超过共享流 [area: connection, area: host, area: plugins, bug, enhancement, performance]
- #1330: [Bug] v0.7.0 STUN 仍只收集到 1 个 srflx（单 stunServer）叠加 6.4s 直连预算，蜂窝 5G 下 P2P 全部回落 Relay [area: connection, area: host, bug, platform: android, status: needs-info]
- #1328: iPhone DSH Remote App：DS Bot 单聊点「添加图片」「上传文件」无反应，Host 收不到请求 [area: ui, bug, platform: ios]
- #1327: [Feature]: 关于右侧这一个能否简化一点 我想要 DSH go的那个侧栏 [area: ui, enhancement, platform: android]
- #1325: [Feature]: Relay 大会话目录可否协商压缩快照并复用现有 transfer 读取？ [area: connection, area: plugins, enhancement, performance]
- #1323: [Bug]: 全局 session/list 到达 2048 行预算后，已登记的旧工作区无法从目录找回会话 [area: host, area: plugins, bug, compatibility, performance]
- #1291: [Bug]: compactHistory 未裁剪 plugin:agent-bridge/tool 等插件工具事件，且移动端 session/follow 首屏窗口过大导致大会话卡顿 [area: host, area: plugins, bug, compatibility, performance]
- #1284: [Bug] 本地 control status 探测在远端链路慢时超过 10s，/api/bot 请求报 control-timeout [area: host, area: plugins, bug, performance, platform: web]
- #1282: [Bug]: 跨设备模型共享把支持图片的模型声明为纯文本，借用端发送图片被拒（MODEL_DOES_NOT_SUPPORT_IMAGES） [area: host, area: plugins, bug, compatibility, status: upstream]
- #1280: [Bug]: [Bug][Android] 切到 LAN 热点 Wi-Fi 后连不上，主机日志收不到新的连接请求；亮屏后也不恢复，必须重启 App（0.6.13） [area: connection, area: host, bug, compatibility, platform: android, status: upstream]
- #1276: [Bug]: Relay 会话频繁静默断开：386 次连接全部中断、Relay 中位寿命 5 分钟、TURN 候选始终为 0 [area: connection, area: host, area: plugins, area: server, bug, compatibility]
- #1275: [Feature]: 支持「在新窗口打开远端」，让官方桌面端本地会话与远端控制并行 [area: host, area: plugins, area: ui, compatibility, enhancement]
- #1272: [Feature]: Show terminals opened by the agent through Remote, read-only first [area: host, area: plugins, compatibility, enhancement, security]
- #1269: [Bug]: [显示] 自建 Server 空 STUN/TURN 时，Android 客户端的 LAN 直连在 Host 端显示为 "P2P" [area: connection, area: host, area: plugins, bug, compatibility]
- #1267: [Bug]: Remote Codex session creation fails with "Agent operation could not be confirmed." when multiple project roots exist (choose-workspace swallowed) [area: host, area: plugins, bug, compatibility]
- #1246: [Bug]: DSH 0.3.0-rc.4 下 Remote Web 打开工作区文件失败：workspaceFiles/readBytes 仍发送 range，Host 要求 options [area: host, bug, compatibility, platform: web, status: needs-info]
- #1231: [Bug]: 本地 Web 工作台点击「管理设备」显示 AUTH_INVALID，单主机空状态易误解 [area: host, area: server, area: ui, bug, platform: web]
- #1228: 运维模式显示 ~/ 会话时，终端触发工作区路径拒绝 [area: host, area: ui, bug, compatibility, platform: web]
- #1202: [Feature]: Windows Host 支持 WSL 里的 ACP 后端（如 WSL 中的 Hermes），供 DSH Go 使用 [area: host, area: plugins, compatibility, enhancement]
- #1195: [P1] 实验 Relay 自适应流量控制与动态发送窗口 [area: connection, area: host, area: server, compatibility, enhancement, performance]
- #1194: [P1] 长会话流式更新仅重算当前轮，建立性能基线并验证结果一致性 [area: ui, enhancement, performance, platform: android, platform: ios]
- #1167: [Bug]: 通过 Remote 访问时 Timeline 讨论无法发送，点「发送给智能体」提示「未能确认是否保存」 [area: host, area: plugins, bug, compatibility, platform: web]
- #1100: [Bug] Self-hosted Server: Host remains MEMBERSHIP_REQUIRED after device removal and re-login [area: connection, area: host, area: server, bug, status: needs-info]
- #1008: [Feature]: 移动端显示 DeepSeek 官方账户余额 [area: host, area: ui, enhancement, platform: android, platform: ios]
- #186: [Proposal] 建立 ds-harness-remote 自有的 Remote Plugin 体系 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: web]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
