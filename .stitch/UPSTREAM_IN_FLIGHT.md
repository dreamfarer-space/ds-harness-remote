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
| `.oxlintrc.json` | #1302 |
| `apps/android/plugins` | #1293 |
| `apps/harmony` | #1304 |
| `apps/ios/modules` | #1293 |
| `apps/server/src` | #1237 |
| `apps/server/web` | #1237 |
| `packages/app-core` | #1304, #1302, #1293, #1174 |
| `packages/app-core/src` | #1174 |
| `packages/app-core/src/app` | #1304, #1266, #1174 |
| `packages/app-core/src/lib` | #1304, #1294, #1266, #1174 |
| `packages/app-core/src/locales` | #1304, #1293, #1266, #1196, #1174 |
| `packages/app-core/src/plugins` | #1304 |
| `packages/app-core/src/screens` | #1304, #1302, #1300, #1297, #1295, #1293, #1266, #1196, #1174 |
| `packages/app-core/src/services` | #1304, #1302, #1299, #1293, #1266, #1174, #1152 |
| `packages/app-core/src/state` | #1304, #1302, #1266, #1196, #1174, #1152 |
| `packages/app-core/src/ui` | #1302, #1293, #1266 |
| `packages/client-core/src` | #1304, #1302, #1266 |
| `packages/plugin/src` | #1304, #1302, #1301, #1293, #1290, #1285, #1266, #1264, #1237, #1152 |
| `packages/plugin/src/acp` | #1303, #1302, #1299, #1296 |
| `packages/plugin/src/client` | #1304, #1302, #1285, #1237 |
| `packages/plugin/src/codex` | #1298, #1266 |
| `packages/plugin/src/rpc-router` | #1304, #1266 |
| `packages/protocol` | #1304, #1293, #1285, #1266 |
| `packages/protocol/src` | #1304, #1293, #1285, #1266 |
| `packages/webrtc/src` | #1152 |
| `relayserver/.dockerignore` | #1285 |
| `relayserver/Dockerfile` | #1285 |
| `relayserver/main.js` | #1285 |
| `relayserver/package-lock.json` | #1285 |
| `relayserver/package.json` | #1285 |
| `relayserver/server.js` | #1285 |

## Active Upstream Open PRs (20)

### #1304: feat: 第三方插件访问协议、Grind 安全桥接与全端原生 UI（Stages 1–6）
- Author: `@dreamfarer-space` | Branch: `upstream/feat-plugin-access-grind-native-ui`
- Touched files: `apps/harmony/entry/src/main/ets/net/PluginCatalog.ets`, `apps/harmony/entry/src/main/ets/net/PluginInventory.ets`, `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`, `apps/harmony/entry/src/main/ets/ui/WorkspaceToolbar.ets`, `apps/harmony/tests/plugin-catalog.test.ts`, `docs/design/DESIGN.md`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/app-core/App.tsx`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/app/use-deep-links-and-share.ts`, `packages/app-core/src/app/use-navigation-stack.ts`, _(+79 more)_

### #1303: 重构 packages/plugin/src/acp/gateway.ts 为声明式 RPC 路由与无状态领域模块
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-acp-gateway-rpc-router`
- Touched files: `packages/plugin/src/acp/gateway.ts`, `packages/plugin/src/acp/gateway/catalog-history-handlers.ts`, `packages/plugin/src/acp/gateway/helpers.ts`, `packages/plugin/src/acp/gateway/inbound-approvals.ts`, `packages/plugin/src/acp/gateway/lifecycle.ts`, `packages/plugin/src/acp/gateway/rpc-router.ts`, `packages/plugin/src/acp/gateway/session-prompt-handlers.ts`, `packages/plugin/src/acp/gateway/types.ts`, `packages/plugin/src/acp/gateway/workspace-handlers.ts`

### #1302: chore(lint): 清理非热点文件 oxlint 警告并升级为 error 门禁
- Author: `@dreamfarer-space` | Branch: `upstream/enforce-oxlint-non-hotzone-rules`
- Touched files: `.oxlintrc.json`, `packages/app-core/scripts/verify-intelligent-ui-renderer.mjs`, `packages/app-core/src/screens/bot-mode-screen.tsx`, `packages/app-core/src/screens/bot-sidebar-section.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings-screen.tsx`, `packages/app-core/src/screens/bot/task-bar.tsx`, `packages/app-core/src/screens/bot/view-card.tsx`, `packages/app-core/src/screens/chat/background-jobs-card.tsx`, `packages/app-core/src/screens/chat/confirm-dialog.tsx`, `packages/app-core/src/screens/chat/session-activity.tsx`, `packages/app-core/src/screens/chat/use-chat-mentions.ts`, `packages/app-core/src/screens/chat/use-chat-scroll.ts`, `packages/app-core/src/screens/chat/use-session-ui-artifacts.ts`, `packages/app-core/src/screens/intelligent-ui-card.tsx`, `packages/app-core/src/screens/pdf-preview.tsx`, _(+36 more)_

### #1301: refactor(plugin): 按运行时域拆出 ClientModeRuntime 协作模块并保留稳定门面
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-client-runtime-collaborators`
- Touched files: `packages/plugin/src/client-auth-enrollment.ts`, `packages/plugin/src/client-connection-pool.ts`, `packages/plugin/src/client-model-share-transport.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client-workspace-session.ts`, `packages/plugin/tests/client-connection-pool.test.ts`

### #1300: refactor(app-core): 将 DS Bot 设置拆分为带控制器 Hook 的特性目录
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-ds-bot-settings-feature-folder`
- Touched files: `packages/app-core/src/screens/bot/ds-bot-settings-screen.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings/async-guards.ts`, `packages/app-core/src/screens/bot/ds-bot-settings/general-models-subpages.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings/index-pages.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings/model.ts`, `packages/app-core/src/screens/bot/ds-bot-settings/overlays.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings/prerequisite-notice.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings/styles.ts`, `packages/app-core/src/screens/bot/ds-bot-settings/subpage-router.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings/team-subpages.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings/use-ds-bot-settings-controller.ts`, `packages/app-core/tests/ds-bot-settings-controller.test.ts`, `packages/app-core/tests/ds-bot-settings-model.test.ts`

### #1299: refactor(types): 以显式边界类型替换 32 处 any 注解
- Author: `@dreamfarer-space` | Branch: `upstream/replace-any-with-explicit-boundary-types`
- Touched files: `packages/app-core/src/services/browse-tracking.ts`, `packages/app-core/tests/live-task-notification.test.ts`, `packages/plugin/src/acp/adapters/isolated-process.ts`, `packages/plugin/src/acp/pi-tool-result.ts`, `packages/plugin/tests/pi-tool-result.test.ts`

### #1298: refactor(plugin): 将 acceptCodexFrame 拆分为处理函数映射并补充单元测试
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-accept-codex-frame-handlers`
- Touched files: `packages/plugin/src/codex/virtual-live.ts`, `packages/plugin/tests/codex-virtual-live.test.ts`

### #1297: refactor(app-core): 从 BotModeScreen 提取选中同步 Hook 与顶栏辅助模块
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-bot-mode-screen-helpers`
- Touched files: `packages/app-core/src/screens/bot-mode-screen.tsx`, `packages/app-core/src/screens/bot/bot-conversation-content.tsx`, `packages/app-core/src/screens/bot/bot-mode-header-actions.ts`, `packages/app-core/src/screens/bot/bot-mode-header.tsx`, `packages/app-core/src/screens/bot/bot-mode-motion.ts`, `packages/app-core/src/screens/bot/use-bot-selection-sync.ts`, `packages/app-core/tests/bot-mode-screen.test.ts`

### #1296: refactor(plugin): 提取可组合的 ACP 历史读取器池与进程生命周期辅助模块
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-acp-history-pool-lifecycle`
- Touched files: `packages/plugin/src/acp/adapters/antigravity-process.ts`, `packages/plugin/src/acp/adapters/claude-process.ts`, `packages/plugin/src/acp/adapters/cursor-process.ts`, `packages/plugin/src/acp/adapters/history-reader-pool.ts`, `packages/plugin/src/acp/adapters/isolated-process.ts`, `packages/plugin/src/acp/adapters/opencode-process.ts`, `packages/plugin/src/acp/adapters/process-lifecycle.ts`, `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts`, `packages/plugin/tests/acp-history-reader-pool.test.ts`

### #1295: refactor(app-core): 在 SessionActivityDock 中提取任务流 Hook 与分区辅助组件
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-session-activity-dock`
- Touched files: `packages/app-core/src/screens/chat/session-activity.tsx`, `packages/app-core/tests/session-activity.test.ts`

### #1294: fix(app-core): treat all 127.0.0.0/8 IPv4 loopback hosts as private
- Author: `@XMbht` | Branch: `fix/server-url-ipv4-loopback`
- Touched files: `packages/app-core/src/lib/server-url.ts`

### #1293: feat(mobile): 接入 DSH Grind 课堂、资料上传与课程会话
- Author: `@liguobao` | Branch: `feat/grind-mobile`
- Touched files: `apps/android/plugins/remote-foreground-service/GrindSpeechModule.kt`, `apps/android/plugins/remote-foreground-service/RemoteForegroundServicePackage.kt`, `apps/android/plugins/with-remote-foreground-service.js`, `apps/ios/modules/remote-native/apple/GrindSpeechModule.swift`, `apps/ios/modules/remote-native/expo-module.config.json`, `docs/protocol.md`, `packages/app-core/package.json`, `packages/app-core/scripts/build-grind.mjs`, `packages/app-core/scripts/grind-client.jsx`, `packages/app-core/scripts/grind-speech.js`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, _(+33 more)_

### #1290: fix(plugin): log upgraded RTC close reasons and ICE diagnostics (#1276)
- Author: `@karlmoriaty` | Branch: `fix/relay-rtc-close-diagnostics`
- Touched files: `packages/plugin/src/ice-servers.ts`, `packages/plugin/src/rpc-router.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/tests/ice-servers.test.ts`, `packages/plugin/tests/rpc-router.test.ts`, `packages/plugin/tests/server-connection.test.ts`

### #1285: feat: 支持在 Remote Host 配置自用中继服务器
- Author: `@liguobao` | Branch: `feat/independent-relay-1166`
- Touched files: `.github/workflows/ci.yml`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime-contract.ts`, `packages/plugin/src/client/relay-settings.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/control-runtime.ts`, `packages/plugin/src/identity-store.ts`, `packages/plugin/src/independent-relay.ts`, `packages/plugin/src/relay-settings.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/service.ts`, _(+13 more)_

### #1266: feat(quota): 新增多后端用量概览与 DeepSeek 官方账户余额展示
- Author: `@dreamfarer-space` | Branch: `feat/usage-quota-overview`
- Touched files: `docs/protocol.md`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/pickers.tsx`, _(+40 more)_

### #1264: fix(plugin): 支持 DSH 0.4 exec-host 工作区路径
- Author: `@IosephusChen` | Branch: `fix/exec-host-workspace-paths`
- Touched files: `docs/compatibility.zh.md`, `packages/plugin/src/exec-host-workspace.ts`, `packages/plugin/src/harness-carrier-compat.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/index.ts`, `packages/plugin/src/service.ts`, `packages/plugin/src/workspace-git.ts`, `packages/plugin/src/workspace-turn-diff.ts`, `packages/plugin/src/workspace-upload-authority.ts`, `packages/plugin/src/workspace-upload-budget.ts`, `packages/plugin/src/workspace-upload.ts`, `packages/plugin/tests/exec-host-fixture.ts`, `packages/plugin/tests/workspace-exec-host-operations.test.ts`, `packages/plugin/tests/workspace-exec-host-scope.test.ts`

### #1237: fix(remote): handle hosts page navigation and clarify local host status
- Author: `@0047ol` | Branch: `fix/workbench-hosts-1231`
- Touched files: `apps/server/src/hosts-navigation.ts`, `apps/server/src/server.ts`, `apps/server/tests/device-route.test.ts`, `apps/server/tests/hosts-navigation.test.ts`, `apps/server/web/src/device-route.ts`, `apps/server/web/src/main.tsx`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/workspaces.ts`

### #1196: feat(app-core): 重构会话导航页布局与底部新建/搜索悬浮栏
- Author: `@dreamfarer-space` | Branch: `feat/redesign-session-nav-drawer`
- Touched files: `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/src/screens/chat/new-session-actions.ts`, `packages/app-core/src/screens/chat/new-session-chrome.tsx`, _(+18 more)_

### #1174: feat(app-core): 支持多Server配置和切换
- Author: `@canghai666x` | Branch: `feat/multi-server-profiles`
- Touched files: `packages/app-core/App.tsx`, `packages/app-core/src/app/root-overlays.tsx`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/lib/server-url.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, _(+23 more)_

### #1152: perf(plugin): 中继重连时优先发送会话首屏与上翻历史
- Author: `@ltmroberthk915` | Branch: `fix/go-relay-recovery`
- Touched files: `docs/protocol.md`, `packages/app-core/src/services/message-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/tests/fast-browse.test.ts`, `packages/app-core/tests/message-actions.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/plugin/src/connection-controller.ts`, `packages/plugin/src/relay-session-queue.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/types.ts`, `packages/plugin/tests/relay-session-queue.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/webrtc/src/serial-send.ts`, `packages/webrtc/tests/serial-send.test.ts`

## Hot-Zone Source Files (241)

- `.github/workflows/ci.yml` (#1285)
- `.oxlintrc.json` (#1302)
- `apps/android/plugins/remote-foreground-service/GrindSpeechModule.kt` (#1293)
- `apps/android/plugins/remote-foreground-service/RemoteForegroundServicePackage.kt` (#1293)
- `apps/android/plugins/with-remote-foreground-service.js` (#1293)
- `apps/harmony/entry/src/main/ets/net/PluginCatalog.ets` (#1304)
- `apps/harmony/entry/src/main/ets/net/PluginInventory.ets` (#1304)
- `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets` (#1304)
- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#1304)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#1304)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#1304)
- `apps/harmony/entry/src/main/ets/ui/WorkspaceToolbar.ets` (#1304)
- `apps/ios/modules/remote-native/apple/GrindSpeechModule.swift` (#1293)
- `apps/ios/modules/remote-native/expo-module.config.json` (#1293)
- `apps/server/src/hosts-navigation.ts` (#1237)
- `apps/server/src/server.ts` (#1237)
- `apps/server/web/src/device-route.ts` (#1237)
- `apps/server/web/src/main.tsx` (#1237)
- `packages/app-core/App.tsx` (#1304, #1174)
- `packages/app-core/package.json` (#1293)
- `packages/app-core/scripts/build-grind.mjs` (#1293)
- `packages/app-core/scripts/grind-client.jsx` (#1293)
- `packages/app-core/scripts/grind-speech.js` (#1293)
- `packages/app-core/scripts/verify-intelligent-ui-renderer.mjs` (#1302)
- `packages/app-core/src/app/root-overlays.tsx` (#1174)
- `packages/app-core/src/app/route-screen-renderer.tsx` (#1304, #1266, #1174)
- `packages/app-core/src/app/use-deep-links-and-share.ts` (#1304)
- `packages/app-core/src/app/use-navigation-stack.ts` (#1304)
- `packages/app-core/src/app/use-session-routing.ts` (#1304)
- `packages/app-core/src/lib/auto-connect.ts` (#1304)
- `packages/app-core/src/lib/navigation.ts` (#1304, #1266, #1174)
- `packages/app-core/src/lib/server-url.ts` (#1294, #1174)
- `packages/app-core/src/locales/de-DE.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/locales/en-US.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/locales/es-ES.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/locales/fr-FR.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/locales/ja-JP.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/locales/pt-BR.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/locales/ru-RU.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/locales/uk-UA.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/locales/zh-CN.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/locales/zh-TW.ts` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/plugins/catalog.ts` (#1304)
- `packages/app-core/src/plugins/extensions-launcher-sheet.tsx` (#1304)
- `packages/app-core/src/plugins/grind/brand-icon.tsx` (#1304)
- `packages/app-core/src/plugins/grind/grind-main-screen.tsx` (#1304)
- `packages/app-core/src/plugins/grind/grind-settings-screen.tsx` (#1304)
- `packages/app-core/src/plugins/grind/grind-sidebar-section.tsx` (#1304)
- `packages/app-core/src/plugins/grind/grind-whiteboard-view.tsx` (#1304)
- `packages/app-core/src/plugins/plugin-settings-index-screen.tsx` (#1304)
- `packages/app-core/src/plugins/readiness.ts` (#1304)
- `packages/app-core/src/plugins/registry.tsx` (#1304)
- `packages/app-core/src/plugins/types.ts` (#1304)
- `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx` (#1196)
- `packages/app-core/src/screens/bot-mode-screen.tsx` (#1304, #1302, #1297)
- `packages/app-core/src/screens/bot-sidebar-section.tsx` (#1302)
- `packages/app-core/src/screens/bot/bot-conversation-content.tsx` (#1297)
- `packages/app-core/src/screens/bot/bot-mode-header-actions.ts` (#1297)
- `packages/app-core/src/screens/bot/bot-mode-header.tsx` (#1297)
- `packages/app-core/src/screens/bot/bot-mode-motion.ts` (#1297)
- `packages/app-core/src/screens/bot/ds-bot-settings-screen.tsx` (#1302, #1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/async-guards.ts` (#1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/general-models-subpages.tsx` (#1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/index-pages.tsx` (#1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/model.ts` (#1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/overlays.tsx` (#1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/prerequisite-notice.tsx` (#1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/styles.ts` (#1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/subpage-router.tsx` (#1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/team-subpages.tsx` (#1300)
- `packages/app-core/src/screens/bot/ds-bot-settings/use-ds-bot-settings-controller.ts` (#1300)
- `packages/app-core/src/screens/bot/task-bar.tsx` (#1302)
- `packages/app-core/src/screens/bot/use-bot-selection-sync.ts` (#1297)
- `packages/app-core/src/screens/bot/view-card.tsx` (#1302)
- `packages/app-core/src/screens/chat-screen.tsx` (#1304, #1266, #1196, #1174)
- `packages/app-core/src/screens/chat/background-jobs-card.tsx` (#1302)
- `packages/app-core/src/screens/chat/confirm-dialog.tsx` (#1302)
- `packages/app-core/src/screens/chat/messages.tsx` (#1196)
- `packages/app-core/src/screens/chat/new-session-actions.ts` (#1196)
- `packages/app-core/src/screens/chat/new-session-chrome.tsx` (#1196)
- `packages/app-core/src/screens/chat/pickers.tsx` (#1266)
- `packages/app-core/src/screens/chat/session-activity.tsx` (#1302, #1295)
- `packages/app-core/src/screens/chat/session-info.tsx` (#1266)
- `packages/app-core/src/screens/chat/styles.ts` (#1266, #1196)
- `packages/app-core/src/screens/chat/use-chat-mentions.ts` (#1302)
- `packages/app-core/src/screens/chat/use-chat-scroll.ts` (#1302)
- `packages/app-core/src/screens/chat/use-session-ui-artifacts.ts` (#1302)
- `packages/app-core/src/screens/grind-screen.tsx` (#1293)
- `packages/app-core/src/screens/home-actions-menu.tsx` (#1304, #1266, #1174)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#1304, #1266, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-chrome.tsx` (#1304, #1293, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-modals.tsx` (#1266, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-sections.ts` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#1304, #1293, #1266, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#1304, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#1304, #1266, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-drag-reorder.ts` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-store.ts` (#1304)
- `packages/app-core/src/screens/host-sessions-drawer/view-config-popover.tsx` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/workspace-section-chrome.tsx` (#1196)
- `packages/app-core/src/screens/host-switcher-sheet.tsx` (#1174)
- `packages/app-core/src/screens/intelligent-ui-card.tsx` (#1302)
- `packages/app-core/src/screens/pdf-preview.tsx` (#1302)
- `packages/app-core/src/screens/server-profiles-sheet.tsx` (#1174)
- `packages/app-core/src/screens/settings-screen.tsx` (#1304, #1174)
- `packages/app-core/src/screens/setup-screens.tsx` (#1174)
- `packages/app-core/src/screens/terminal-panel.tsx` (#1302)
- `packages/app-core/src/screens/usage-quota/drawer-quota-card.tsx` (#1266)
- `packages/app-core/src/screens/usage-quota/format.ts` (#1266)
- `packages/app-core/src/screens/usage-quota/quota-columns.tsx` (#1266)
- `packages/app-core/src/screens/usage-quota/quota-tube.tsx` (#1266)
- `packages/app-core/src/screens/usage-quota/usage-quota-screen.tsx` (#1266)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#1302)
- `packages/app-core/src/screens/workspace-modals.tsx` (#1302)
- `packages/app-core/src/services/api.ts` (#1302)
- `packages/app-core/src/services/bot-media.ts` (#1293)
- `packages/app-core/src/services/browse-memory.ts` (#1304, #1174)
- `packages/app-core/src/services/browse-tracking.ts` (#1304, #1299)
- `packages/app-core/src/services/connection.ts` (#1304, #1266)
- `packages/app-core/src/services/grind-catalog.ts` (#1304)
- `packages/app-core/src/services/grind-native.ios.ts` (#1293)
- `packages/app-core/src/services/grind-native.ts` (#1293)
- `packages/app-core/src/services/grind-preferences.ts` (#1293)
- `packages/app-core/src/services/message-actions.ts` (#1152)
- `packages/app-core/src/services/plugin-inventory.ts` (#1304)
- `packages/app-core/src/services/remote-runtime.ts` (#1304, #1266)
- `packages/app-core/src/services/server-session-manager.ts` (#1174)
- `packages/app-core/src/services/storage.ts` (#1293, #1174)
- `packages/app-core/src/state/account-actions.ts` (#1266, #1174)
- `packages/app-core/src/state/connection-actions.ts` (#1304, #1266)
- `packages/app-core/src/state/grind-store.ts` (#1304)
- `packages/app-core/src/state/session-actions.ts` (#1196, #1152)
- `packages/app-core/src/state/session-event-actions.ts` (#1302)
- `packages/app-core/src/state/store-state.ts` (#1304, #1266, #1196, #1174)
- `packages/app-core/src/state/store.ts` (#1304, #1266, #1174)
- `packages/app-core/src/state/usage-quota-store.ts` (#1266)
- `packages/app-core/src/state/workspace-actions.ts` (#1304)
- `packages/app-core/src/types.ts` (#1174)
- `packages/app-core/src/ui/brand-icons.tsx` (#1266)
- `packages/app-core/src/ui/chat-image.tsx` (#1302)
- `packages/app-core/src/ui/grind-icon.tsx` (#1293)
- `packages/app-core/src/ui/markdown.tsx` (#1302)
- `packages/app-core/src/ui/mermaid/mermaid-renderer.tsx` (#1302)
- `packages/app-core/src/ui/mode-switch-button.tsx` (#1293)
- `packages/app-core/src/ui/sheet.tsx` (#1293)
- `packages/client-core/src/grind-client.ts` (#1304)
- `packages/client-core/src/harness-questions.ts` (#1302)
- `packages/client-core/src/index.ts` (#1304, #1266)
- `packages/client-core/src/remote-gateway.ts` (#1304)
- `packages/client-core/src/usage-quota-client.ts` (#1266)
- `packages/plugin/src/acp/adapters/antigravity-process.ts` (#1302, #1296)
- `packages/plugin/src/acp/adapters/claude-process.ts` (#1296)
- `packages/plugin/src/acp/adapters/cursor-process.ts` (#1296)
- `packages/plugin/src/acp/adapters/history-reader-pool.ts` (#1296)
- `packages/plugin/src/acp/adapters/isolated-process.ts` (#1299, #1296)
- `packages/plugin/src/acp/adapters/opencode-process.ts` (#1296)
- `packages/plugin/src/acp/adapters/process-lifecycle.ts` (#1296)
- `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts` (#1296)
- `packages/plugin/src/acp/backend-installer.ts` (#1302)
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
- `packages/plugin/src/client-auth-enrollment.ts` (#1301)
- `packages/plugin/src/client-capabilities.ts` (#1302)
- `packages/plugin/src/client-connection-pool.ts` (#1301)
- `packages/plugin/src/client-locale.ts` (#1304, #1285, #1237)
- `packages/plugin/src/client-model-share-transport.ts` (#1301)
- `packages/plugin/src/client-runtime-contract.ts` (#1304, #1285)
- `packages/plugin/src/client-runtime.ts` (#1301)
- `packages/plugin/src/client-workspace-session.ts` (#1301)
- `packages/plugin/src/client.ts` (#1302)
- `packages/plugin/src/client/hive-settings.ts` (#1302)
- `packages/plugin/src/client/pairing.ts` (#1302)
- `packages/plugin/src/client/presentation.ts` (#1302)
- `packages/plugin/src/client/relay-settings.ts` (#1285)
- `packages/plugin/src/client/settings.ts` (#1304, #1285)
- `packages/plugin/src/client/shell.ts` (#1285)
- `packages/plugin/src/client/types.ts` (#1304, #1285)
- `packages/plugin/src/client/workspaces.ts` (#1237)
- `packages/plugin/src/codex/domain.ts` (#1266)
- `packages/plugin/src/codex/virtual-live.ts` (#1298)
- `packages/plugin/src/config.ts` (#1304)
- `packages/plugin/src/connection-controller.ts` (#1152)
- `packages/plugin/src/control-runtime.ts` (#1304, #1285)
- `packages/plugin/src/exec-host-workspace.ts` (#1264)
- `packages/plugin/src/grind-http.ts` (#1304)
- `packages/plugin/src/grind-route-bridge.ts` (#1304)
- `packages/plugin/src/grind-upload.ts` (#1304, #1293)
- `packages/plugin/src/harness-carrier-compat.ts` (#1264)
- `packages/plugin/src/harness-remote-bridge.ts` (#1264)
- `packages/plugin/src/harness-version.ts` (#1302)
- `packages/plugin/src/ice-servers.ts` (#1290)
- `packages/plugin/src/identity-store.ts` (#1285)
- `packages/plugin/src/independent-relay.ts` (#1285)
- `packages/plugin/src/index.ts` (#1304, #1293, #1264)
- `packages/plugin/src/native-rtc-helper.ts` (#1302)
- `packages/plugin/src/plugin-http.ts` (#1293)
- `packages/plugin/src/plugin-route-bridge.ts` (#1293)
- `packages/plugin/src/plugin-route-dispatcher.ts` (#1293)
- `packages/plugin/src/preferred-connection.ts` (#1302)
- `packages/plugin/src/relay-session-queue.ts` (#1152)
- `packages/plugin/src/relay-settings.ts` (#1285)
- `packages/plugin/src/rpc-router.ts` (#1304, #1290)
- `packages/plugin/src/rpc-router/options.ts` (#1304, #1266)
- `packages/plugin/src/rpc-router/routes-features.ts` (#1266)
- `packages/plugin/src/rpc-router/routes-transport.ts` (#1304)
- `packages/plugin/src/rpc-router/transport-describe.ts` (#1304, #1266)
- `packages/plugin/src/rpc-router/types.ts` (#1304, #1266)
- `packages/plugin/src/server-connection.ts` (#1290, #1285, #1152)
- `packages/plugin/src/service.ts` (#1304, #1285, #1266, #1264)
- `packages/plugin/src/types.ts` (#1152)
- `packages/plugin/src/usage-quota.ts` (#1266)
- `packages/plugin/src/workspace-git.ts` (#1264)
- `packages/plugin/src/workspace-turn-diff.ts` (#1264)
- `packages/plugin/src/workspace-upload-authority.ts` (#1264)
- `packages/plugin/src/workspace-upload-budget.ts` (#1264)
- `packages/plugin/src/workspace-upload.ts` (#1264)
- `packages/protocol/fixtures/protocol/v1/control/connect.json` (#1285)
- `packages/protocol/fixtures/protocol/v1/manifest.json` (#1304, #1266)
- `packages/protocol/fixtures/protocol/v1/negotiation/plugin-access.json` (#1304)
- `packages/protocol/fixtures/protocol/v1/negotiation/plugin-http.json` (#1293)
- `packages/protocol/fixtures/protocol/v1/negotiation/usage-quota.json` (#1266)
- `packages/protocol/src/grind.ts` (#1293)
- `packages/protocol/src/index.ts` (#1304, #1293, #1285, #1266)
- `packages/protocol/src/plugin-access.ts` (#1304)
- `packages/protocol/src/usage-quota.ts` (#1266)
- `packages/webrtc/src/serial-send.ts` (#1152)
- `relayserver/.dockerignore` (#1285)
- `relayserver/Dockerfile` (#1285)
- `relayserver/main.js` (#1285)
- `relayserver/package-lock.json` (#1285)
- `relayserver/package.json` (#1285)
- `relayserver/server.js` (#1285)

## Recent Open Upstream Issues (Top 30)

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
- #1241: [Bug]: [Android][OPPO] 亮屏切后台约 5 秒被 Hans 冻结进程，LAN WebRTC 约 18 秒后断开（0.6.13，前台服务已运行，Relay 对照存活） [area: connection, area: host, bug, compatibility, platform: android, status: upstream]
- #1231: [Bug]: 本地 Web 工作台点击「管理设备」显示 AUTH_INVALID，单主机空状态易误解 [area: host, area: server, area: ui, bug, platform: web]
- #1228: 运维模式显示 ~/ 会话时，终端触发工作区路径拒绝 [area: host, area: ui, bug, compatibility, platform: web]
- #1202: [Feature]: Windows Host 支持 WSL 里的 ACP 后端（如 WSL 中的 Hermes），供 DSH Go 使用 [area: host, area: plugins, compatibility, enhancement]
- #1195: [P1] 实验 Relay 自适应流量控制与动态发送窗口 [area: connection, area: host, area: server, compatibility, enhancement, performance]
- #1194: [P1] 长会话流式更新仅重算当前轮，建立性能基线并验证结果一致性 [area: ui, enhancement, performance, platform: android, platform: ios]
- #1193: [P0] 重连后恢复多 Agent 运行快照与 Attention Inbox [area: host, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1192: [P0] 移动端回到前台后验证端到端连接活性并恢复失效链路 [area: connection, enhancement, platform: android, platform: ios]
- #1191: [P0] 统一会话消息合并规则（Ledger），补齐迟到历史与流式覆盖回归 [area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1190: [P1][性能] 长会话流式增量计算、移动端基线与 Relay 自适应窗口实验 [area: connection, area: host, area: server, area: ui, compatibility, enhancement, performance, platform: android, platform: ios]
- #1189: [P0][可靠性] 防止迟到历史覆盖实时消息，恢复前台连接和多 Agent 运行状态 [area: connection, area: host, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1180: [确认] 远程会话审批被第三方镜像客户端已答后，原生审批 UI 是否仍会保留/二次弹卡？ [area: host, area: plugins, area: ui, compatibility, question]
- #1176: [Feature]: 希望添加类型dsh-go页面的原生插件使用 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1167: [Bug]: 通过 Remote 访问时 Timeline 讨论无法发送，点「发送给智能体」提示「未能确认是否保存」 [area: host, area: plugins, bug, compatibility, platform: web]
- #1166: [Feature]: Host 单端配置自建 Relay，App 和 Web 通过现有加密连接协商切换 [area: connection, area: host, area: server, compatibility, enhancement, platform: android, platform: ios, platform: web, security]
- #1138: [Feature/UX] Computer Use 本地审批被拦下时，请向远程客户端同步只读的「等待主机确认」状态 [area: host, area: ui, compatibility, enhancement, security]
- #1133: [Feature]: 保存多个 Server 配置，并支持在自建 Server 与托管 Server 之间快速切换 [area: connection, area: ui, enhancement, platform: android, platform: ios]
- #186: [Proposal] 建立 ds-harness-remote 自有的 Remote Plugin 体系 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: web]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
