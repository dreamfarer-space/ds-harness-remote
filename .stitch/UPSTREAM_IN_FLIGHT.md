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
| `apps/server/src` | #1314, #1307, #1237 |
| `apps/server/web` | #1307, #1237 |
| `packages/app-core` | #1302, #1174 |
| `packages/app-core/src` | #1174 |
| `packages/app-core/src/app` | #1174 |
| `packages/app-core/src/lib` | #1174 |
| `packages/app-core/src/locales` | #1196, #1174 |
| `packages/app-core/src/screens` | #1302, #1196, #1174 |
| `packages/app-core/src/services` | #1302, #1299, #1174, #1152 |
| `packages/app-core/src/state` | #1302, #1196, #1174, #1152 |
| `packages/app-core/src/ui` | #1302 |
| `packages/client-core/src` | #1302 |
| `packages/crypto/src` | #1308 |
| `packages/plugin/src` | #1315, #1311, #1302, #1301, #1290, #1285, #1237, #1152 |
| `packages/plugin/src/acp` | #1303, #1302, #1299, #1296 |
| `packages/plugin/src/attention-tracker` | #1311 |
| `packages/plugin/src/client` | #1302, #1285, #1237 |
| `packages/protocol` | #1285 |
| `packages/protocol/src` | #1285 |
| `packages/webrtc/src` | #1152 |
| `relayserver/.dockerignore` | #1285 |
| `relayserver/Dockerfile` | #1285 |
| `relayserver/main.js` | #1285 |
| `relayserver/package-lock.json` | #1285 |
| `relayserver/package.json` | #1285 |
| `relayserver/server.js` | #1285 |

## Active Upstream Open PRs (16)

### #1315: perf(plugin): coalesce concurrent plugin route status probes (#1284)
- Author: `@karlmoriaty` | Branch: `fix/plugin-route-status-coalesce`
- Touched files: `packages/plugin/src/plugin-route-client.ts`, `packages/plugin/tests/plugin-route-client.test.ts`

### #1314: fix(server): report MEMBERSHIP_REQUIRED for revoked target devices (#1100)
- Author: `@karlmoriaty` | Branch: `fix/revoked-device-presence-membership`
- Touched files: `apps/server/src/server.ts`, `apps/server/tests/server.test.ts`

### #1311: fix(attention): aggregate subagent states, offline turn recovery, and passive observability
- Author: `@luojiyin1987` | Branch: `fix/host-attention-subagent-observability-1193`
- Touched files: `packages/plugin/src/attention-tracker.ts`, `packages/plugin/src/attention-tracker/ds-bot-feed-observer.ts`, `packages/plugin/src/attention-tracker/harness-observer.ts`, `packages/plugin/src/attention-tracker/helpers.ts`, `packages/plugin/tests/attention-tracker.test.ts`

### #1308: perf(crypto): 减少 Node.js ChaChaPoly 的整帧复制和 IV 缓冲区分配
- Author: `@dreamfarer-space` | Branch: `upstream/node-chachapoly-direct-output`
- Touched files: `packages/crypto/src/node-chacha-poly.ts`, `packages/crypto/src/noise.ts`, `packages/crypto/tests/node-chacha-poly.test.ts`

### #1307: fix(server): 统一设备改名的 UTF-8 字节限制并严格解析 Control WebSocket 帧
- Author: `@dreamfarer-space` | Branch: `upstream/server-rename-control-validation`
- Touched files: `apps/server/src/gateway.ts`, `apps/server/src/server.ts`, `apps/server/src/store.ts`, `apps/server/tests/refresh-recovery.test.ts`, `apps/server/tests/server.test.ts`, `apps/server/web/src/DevicesPage.tsx`

### #1303: 重构 packages/plugin/src/acp/gateway.ts 为声明式 RPC 路由与无状态领域模块
- Author: `@dreamfarer-space` | Branch: `upstream/refactor-acp-gateway-rpc-router`
- Touched files: `packages/plugin/src/acp/gateway.ts`, `packages/plugin/src/acp/gateway/catalog-history-handlers.ts`, `packages/plugin/src/acp/gateway/helpers.ts`, `packages/plugin/src/acp/gateway/inbound-approvals.ts`, `packages/plugin/src/acp/gateway/lifecycle.ts`, `packages/plugin/src/acp/gateway/rpc-router.ts`, `packages/plugin/src/acp/gateway/session-prompt-handlers.ts`, `packages/plugin/src/acp/gateway/types.ts`, `packages/plugin/src/acp/gateway/workspace-handlers.ts`

### #1302: chore(lint): 清理非热点文件 oxlint 警告并升级为 error 门禁
- Author: `@dreamfarer-space` | Branch: `upstream/enforce-oxlint-non-hotzone-rules`
- Touched files: `.oxlintrc.json`, `packages/app-core/scripts/verify-intelligent-ui-renderer.mjs`, `packages/app-core/src/screens/bot-sidebar-section.tsx`, `packages/app-core/src/screens/bot/task-bar.tsx`, `packages/app-core/src/screens/bot/view-card.tsx`, `packages/app-core/src/screens/chat/background-jobs-card.tsx`, `packages/app-core/src/screens/chat/confirm-dialog.tsx`, `packages/app-core/src/screens/chat/use-chat-mentions.ts`, `packages/app-core/src/screens/chat/use-chat-scroll.ts`, `packages/app-core/src/screens/chat/use-session-ui-artifacts.ts`, `packages/app-core/src/screens/intelligent-ui-card.tsx`, `packages/app-core/src/screens/pdf-preview.tsx`, `packages/app-core/src/screens/terminal-panel.tsx`, `packages/app-core/src/screens/usage-quota/usage-quota-screen.tsx`, `packages/app-core/src/screens/workspace-file-viewer.tsx`, _(+34 more)_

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
- Touched files: `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/src/screens/chat/new-session-actions.ts`, `packages/app-core/src/screens/chat/new-session-chrome.tsx`, _(+18 more)_

### #1174: feat(app-core): 支持多Server配置和切换
- Author: `@canghai666x` | Branch: `feat/multi-server-profiles`
- Touched files: `packages/app-core/App.tsx`, `packages/app-core/src/app/root-overlays.tsx`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/lib/server-url.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, _(+23 more)_

### #1152: perf(plugin): 中继重连时优先发送会话首屏与上翻历史
- Author: `@ltmroberthk915` | Branch: `fix/go-relay-recovery`
- Touched files: `docs/protocol.md`, `packages/app-core/src/services/message-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/tests/fast-browse.test.ts`, `packages/app-core/tests/message-actions.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/plugin/src/connection-controller.ts`, `packages/plugin/src/relay-session-queue.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/types.ts`, `packages/plugin/tests/relay-session-queue.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/webrtc/src/serial-send.ts`, `packages/webrtc/tests/serial-send.test.ts`

## Hot-Zone Source Files (143)

- `.github/workflows/ci.yml` (#1285)
- `.oxlintrc.json` (#1302)
- `apps/server/src/gateway.ts` (#1307)
- `apps/server/src/hosts-navigation.ts` (#1237)
- `apps/server/src/server.ts` (#1314, #1307, #1237)
- `apps/server/src/store.ts` (#1307)
- `apps/server/web/src/device-route.ts` (#1237)
- `apps/server/web/src/DevicesPage.tsx` (#1307)
- `apps/server/web/src/main.tsx` (#1237)
- `packages/app-core/App.tsx` (#1174)
- `packages/app-core/scripts/verify-intelligent-ui-renderer.mjs` (#1302)
- `packages/app-core/src/app/root-overlays.tsx` (#1174)
- `packages/app-core/src/app/route-screen-renderer.tsx` (#1174)
- `packages/app-core/src/lib/navigation.ts` (#1174)
- `packages/app-core/src/lib/server-url.ts` (#1174)
- `packages/app-core/src/locales/de-DE.ts` (#1196, #1174)
- `packages/app-core/src/locales/en-US.ts` (#1196, #1174)
- `packages/app-core/src/locales/es-ES.ts` (#1196, #1174)
- `packages/app-core/src/locales/fr-FR.ts` (#1196, #1174)
- `packages/app-core/src/locales/ja-JP.ts` (#1196, #1174)
- `packages/app-core/src/locales/pt-BR.ts` (#1196, #1174)
- `packages/app-core/src/locales/ru-RU.ts` (#1196, #1174)
- `packages/app-core/src/locales/uk-UA.ts` (#1196, #1174)
- `packages/app-core/src/locales/zh-CN.ts` (#1196, #1174)
- `packages/app-core/src/locales/zh-TW.ts` (#1196, #1174)
- `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx` (#1196)
- `packages/app-core/src/screens/bot-sidebar-section.tsx` (#1302)
- `packages/app-core/src/screens/bot/task-bar.tsx` (#1302)
- `packages/app-core/src/screens/bot/view-card.tsx` (#1302)
- `packages/app-core/src/screens/chat-screen.tsx` (#1196, #1174)
- `packages/app-core/src/screens/chat/background-jobs-card.tsx` (#1302)
- `packages/app-core/src/screens/chat/confirm-dialog.tsx` (#1302)
- `packages/app-core/src/screens/chat/messages.tsx` (#1196)
- `packages/app-core/src/screens/chat/new-session-actions.ts` (#1196)
- `packages/app-core/src/screens/chat/new-session-chrome.tsx` (#1196)
- `packages/app-core/src/screens/chat/styles.ts` (#1196)
- `packages/app-core/src/screens/chat/use-chat-mentions.ts` (#1302)
- `packages/app-core/src/screens/chat/use-chat-scroll.ts` (#1302)
- `packages/app-core/src/screens/chat/use-session-ui-artifacts.ts` (#1302)
- `packages/app-core/src/screens/home-actions-menu.tsx` (#1174)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-chrome.tsx` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-modals.tsx` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-sections.ts` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-drag-reorder.ts` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/view-config-popover.tsx` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/workspace-section-chrome.tsx` (#1196)
- `packages/app-core/src/screens/host-switcher-sheet.tsx` (#1174)
- `packages/app-core/src/screens/intelligent-ui-card.tsx` (#1302)
- `packages/app-core/src/screens/pdf-preview.tsx` (#1302)
- `packages/app-core/src/screens/server-profiles-sheet.tsx` (#1174)
- `packages/app-core/src/screens/settings-screen.tsx` (#1174)
- `packages/app-core/src/screens/setup-screens.tsx` (#1174)
- `packages/app-core/src/screens/terminal-panel.tsx` (#1302)
- `packages/app-core/src/screens/usage-quota/usage-quota-screen.tsx` (#1302)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#1302)
- `packages/app-core/src/screens/workspace-modals.tsx` (#1302)
- `packages/app-core/src/services/api.ts` (#1302)
- `packages/app-core/src/services/browse-memory.ts` (#1174)
- `packages/app-core/src/services/browse-tracking.ts` (#1299)
- `packages/app-core/src/services/message-actions.ts` (#1152)
- `packages/app-core/src/services/server-session-manager.ts` (#1174)
- `packages/app-core/src/services/storage.ts` (#1174)
- `packages/app-core/src/state/account-actions.ts` (#1174)
- `packages/app-core/src/state/session-actions.ts` (#1196, #1152)
- `packages/app-core/src/state/session-event-actions.ts` (#1302)
- `packages/app-core/src/state/store-state.ts` (#1196, #1174)
- `packages/app-core/src/state/store.ts` (#1174)
- `packages/app-core/src/types.ts` (#1174)
- `packages/app-core/src/ui/chat-image.tsx` (#1302)
- `packages/app-core/src/ui/markdown.tsx` (#1302)
- `packages/app-core/src/ui/mermaid/mermaid-renderer.tsx` (#1302)
- `packages/client-core/src/harness-questions.ts` (#1302)
- `packages/crypto/src/node-chacha-poly.ts` (#1308)
- `packages/crypto/src/noise.ts` (#1308)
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
- `packages/plugin/src/attention-tracker.ts` (#1311)
- `packages/plugin/src/attention-tracker/ds-bot-feed-observer.ts` (#1311)
- `packages/plugin/src/attention-tracker/harness-observer.ts` (#1311)
- `packages/plugin/src/attention-tracker/helpers.ts` (#1311)
- `packages/plugin/src/client-auth-enrollment.ts` (#1301)
- `packages/plugin/src/client-capabilities.ts` (#1302)
- `packages/plugin/src/client-connection-pool.ts` (#1301)
- `packages/plugin/src/client-locale.ts` (#1285, #1237)
- `packages/plugin/src/client-model-share-transport.ts` (#1301)
- `packages/plugin/src/client-runtime-contract.ts` (#1285)
- `packages/plugin/src/client-runtime.ts` (#1301)
- `packages/plugin/src/client-workspace-session.ts` (#1301)
- `packages/plugin/src/client.ts` (#1302)
- `packages/plugin/src/client/hive-settings.ts` (#1302)
- `packages/plugin/src/client/pairing.ts` (#1302)
- `packages/plugin/src/client/presentation.ts` (#1302)
- `packages/plugin/src/client/relay-settings.ts` (#1285)
- `packages/plugin/src/client/settings.ts` (#1285)
- `packages/plugin/src/client/shell.ts` (#1285)
- `packages/plugin/src/client/types.ts` (#1285)
- `packages/plugin/src/client/workspaces.ts` (#1237)
- `packages/plugin/src/connection-controller.ts` (#1152)
- `packages/plugin/src/control-runtime.ts` (#1285)
- `packages/plugin/src/harness-version.ts` (#1302)
- `packages/plugin/src/ice-servers.ts` (#1290)
- `packages/plugin/src/identity-store.ts` (#1285)
- `packages/plugin/src/independent-relay.ts` (#1285)
- `packages/plugin/src/native-rtc-helper.ts` (#1302)
- `packages/plugin/src/plugin-route-client.ts` (#1315)
- `packages/plugin/src/preferred-connection.ts` (#1302)
- `packages/plugin/src/relay-session-queue.ts` (#1152)
- `packages/plugin/src/relay-settings.ts` (#1285)
- `packages/plugin/src/rpc-router.ts` (#1290)
- `packages/plugin/src/server-connection.ts` (#1290, #1285, #1152)
- `packages/plugin/src/service.ts` (#1285)
- `packages/plugin/src/types.ts` (#1152)
- `packages/protocol/fixtures/protocol/v1/control/connect.json` (#1285)
- `packages/protocol/src/index.ts` (#1285)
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
- #1100: [Bug] Self-hosted Server: Host remains MEMBERSHIP_REQUIRED after device removal and re-login [area: connection, area: host, area: server, bug, status: needs-info]
- #1008: [Feature]: 移动端显示 DeepSeek 官方账户余额 [area: host, area: ui, enhancement, platform: android, platform: ios]
- #186: [Proposal] 建立 ds-harness-remote 自有的 Remote Plugin 体系 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: web]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
