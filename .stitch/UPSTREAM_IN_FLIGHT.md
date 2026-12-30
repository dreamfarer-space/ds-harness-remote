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
| `apps/server/src` | #1237 |
| `apps/server/web` | #1237 |
| `packages/app-core` | #1265, #1174 |
| `packages/app-core/src` | #1174 |
| `packages/app-core/src/app` | #1266, #1265, #1174 |
| `packages/app-core/src/lib` | #1266, #1265, #1174 |
| `packages/app-core/src/locales` | #1266, #1265, #1196, #1174 |
| `packages/app-core/src/screens` | #1281, #1266, #1265, #1196, #1174 |
| `packages/app-core/src/services` | #1281, #1266, #1174, #1171, #1152 |
| `packages/app-core/src/state` | #1281, #1266, #1196, #1174, #1171, #1152 |
| `packages/app-core/src/ui` | #1266, #1265 |
| `packages/client-core/src` | #1266, #1208 |
| `packages/plugin/src` | #1279, #1278, #1266, #1264, #1258, #1255, #1237, #1221, #1152, #1151, #1114 |
| `packages/plugin/src/acp` | #1208 |
| `packages/plugin/src/client` | #1255, #1237, #1221, #1114 |
| `packages/plugin/src/codex` | #1266, #1151 |
| `packages/plugin/src/hive` | #1270, #1254, #1151 |
| `packages/plugin/src/rpc-router` | #1266 |
| `packages/protocol` | #1266 |
| `packages/protocol/src` | #1266 |
| `packages/webrtc/src` | #1152 |

## Active Upstream Open PRs (19)

### #1281: perf(app-core): incrementally derive active turn transcript during streaming
- Author: `@luojiyin1987` | Branch: `perf/incremental-transcript-1194`
- Touched files: `packages/app-core/src/screens/chat/transcript-derivation.ts`, `packages/app-core/src/screens/chat/use-chat-transcript.ts`, `packages/app-core/src/screens/chat/use-session-ui-artifacts.ts`, `packages/app-core/src/services/codex-subagents.ts`, `packages/app-core/src/state/ui-artifacts.ts`, `packages/app-core/tests/chat-transcript-incremental.test.ts`

### #1279: fix(plugin): 补充独立 Relay 数据连接断开诊断
- Author: `@kasnars` | Branch: `fix/relay-data-close-diagnostics`
- Touched files: `docs/network.md`, `packages/plugin/src/server-connection.ts`, `packages/plugin/tests/server-connection.test.ts`

### #1278: fix(plugin): allow explicit hostc tunnel ports
- Author: `@IosephusChen` | Branch: `fix/hostc-explicit-port`
- Touched files: `packages/plugin/src/dsh-web-host.ts`, `packages/plugin/tests/dsh-web-host.test.ts`

### #1270: fix(plugin): prompt for a workspace when Hive cannot select one
- Author: `@Darvinini-Xray` | Branch: `fix/hive-choose-workspace-1267`
- Touched files: `packages/plugin/src/hive/dsh.ts`, `packages/plugin/src/hive/host.ts`, `packages/plugin/tests/hive-dsh.test.ts`, `packages/plugin/tests/hive.test.ts`

### #1266: feat(quota): 新增多后端用量概览与 DeepSeek 官方账户余额展示
- Author: `@dreamfarer-space` | Branch: `feat/usage-quota-overview`
- Touched files: `docs/protocol.md`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/pickers.tsx`, _(+40 more)_

### #1265: feat(app-core): 重构移动端分组设置页并统一多级导航
- Author: `@canghai666x` | Branch: `refactor/ios-style-settings`
- Touched files: `docs/design/DESIGN.md`, `packages/app-core/App.tsx`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/app/use-navigation-stack.ts`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, _(+19 more)_

### #1264: fix(plugin): 支持 DSH 0.4 exec-host 工作区路径
- Author: `@IosephusChen` | Branch: `fix/exec-host-workspace-paths`
- Touched files: `docs/compatibility.zh.md`, `packages/plugin/src/exec-host-workspace.ts`, `packages/plugin/src/harness-carrier-compat.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/index.ts`, `packages/plugin/src/service.ts`, `packages/plugin/src/workspace-git.ts`, `packages/plugin/src/workspace-turn-diff.ts`, `packages/plugin/src/workspace-upload-authority.ts`, `packages/plugin/src/workspace-upload-budget.ts`, `packages/plugin/src/workspace-upload.ts`, `packages/plugin/tests/exec-host-fixture.ts`, `packages/plugin/tests/workspace-exec-host-operations.test.ts`, `packages/plugin/tests/workspace-exec-host-scope.test.ts`

### #1258: test(plugin): cover relay upload limit edge cases
- Author: `@Yubiao-Li` | Branch: `fix/relay-upload-limit-followups`
- Touched files: `packages/plugin/src/client-locale.ts`, `packages/plugin/src/remote-upload-client.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`, `packages/plugin/tests/remote-typert-gateway.test.ts`, `packages/plugin/tests/remote-upload.test.ts`, `packages/plugin/tests/server-connection.test.ts`

### #1255: feat(plugin): 本机更新检查、发布渠道和空闲升级授权
- Author: `@liguobao` | Branch: `feat/local-idle-plugin-upgrade`
- Touched files: `docs/design/plugin/functional-design.md`, `docs/installation.md`, `docs/installation.zh.md`, `packages/plugin/src/client-connection.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client/plugin-upgrade.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/config.ts`, `packages/plugin/src/connection-controller.ts`, `packages/plugin/src/control-runtime.ts`, `packages/plugin/src/idle-upgrade.ts`, `packages/plugin/src/index.ts`, _(+13 more)_

### #1254: fix(plugin): accept structured members[] when opening Hive rooms
- Author: `@gongfpp` | Branch: `fix/1233-hive-members`
- Touched files: `docs/protocol.md`, `packages/plugin/src/hive/host.ts`, `packages/plugin/src/hive/room.ts`, `packages/plugin/tests/hive.test.ts`

### #1237: fix(remote): handle hosts page navigation and clarify local host status
- Author: `@0047ol` | Branch: `fix/workbench-hosts-1231`
- Touched files: `apps/server/src/hosts-navigation.ts`, `apps/server/src/server.ts`, `apps/server/tests/device-route.test.ts`, `apps/server/tests/hosts-navigation.test.ts`, `apps/server/web/src/device-route.ts`, `apps/server/web/src/main.tsx`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/workspaces.ts`

### #1221: feat(plugin): aggregate remote sessions with review fixes
- Author: `@Railhz` | Branch: `feat/session-aggregation`
- Touched files: `README.md`, `docs/CHANGELOG.md`, `docs/README.md`, `docs/session-aggregation.md`, `docs/session-aggregation.zh.md`, `packages/plugin/README.md`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/federated-session-section.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/config.ts`, _(+8 more)_

### #1208: fix(plugin): discover Cursor desktop workspaces
- Author: `@zzalancelot` | Branch: `codex/fix-cursor-workspace-discovery`
- Touched files: `docs/acp-remote.md`, `packages/client-core/src/acp-client.ts`, `packages/client-core/tests/acp-client.test.ts`, `packages/plugin/src/acp/adapters/cursor-process.ts`, `packages/plugin/src/acp/adapters/isolated-process.ts`, `packages/plugin/src/acp/cursor-workspaces.ts`, `packages/plugin/src/acp/gateway.ts`, `packages/plugin/src/acp/virtual-catalog.ts`, `packages/plugin/tests/acp-gateway.test.ts`, `packages/plugin/tests/acp-pi-projection.test.ts`, `packages/plugin/tests/cursor-workspaces.test.ts`

### #1196: feat(app-core): 重构会话导航页布局与底部新建/搜索悬浮栏
- Author: `@dreamfarer-space` | Branch: `feat/redesign-session-nav-drawer`
- Touched files: `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/src/screens/chat/new-session-actions.ts`, `packages/app-core/src/screens/chat/new-session-chrome.tsx`, _(+18 more)_

### #1174: feat(app-core): 支持多Server配置和切换
- Author: `@canghai666x` | Branch: `feat/multi-server-profiles`
- Touched files: `packages/app-core/App.tsx`, `packages/app-core/src/app/root-overlays.tsx`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/lib/server-url.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, _(+23 more)_

### #1171: fix(app-core): 清理已移除主机的工作区收藏及最近连接状态
- Author: `@kasnars` | Branch: `fix/mobile-remembered-host-cleanup`
- Touched files: `packages/app-core/src/services/device-directory.ts`, `packages/app-core/src/services/storage.ts`, `packages/app-core/src/state/account-actions.ts`, `packages/app-core/src/state/account-effects.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store.ts`, `packages/app-core/src/state/workspace-actions.ts`, `packages/app-core/tests/account-workspace-cleanup.test.ts`, `packages/app-core/tests/device-directory.test.ts`, `packages/app-core/tests/error-banner.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/app-core/tests/state-operation-isolation.test.ts`

### #1152: perf(plugin): 中继重连时优先发送会话首屏与上翻历史
- Author: `@ltmroberthk915` | Branch: `fix/go-relay-recovery`
- Touched files: `docs/protocol.md`, `packages/app-core/src/services/message-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/tests/fast-browse.test.ts`, `packages/app-core/tests/message-actions.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/plugin/src/connection-controller.ts`, `packages/plugin/src/relay-session-queue.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/types.ts`, `packages/plugin/tests/relay-session-queue.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/webrtc/src/serial-send.ts`, `packages/webrtc/tests/serial-send.test.ts`

### #1151: feat(plugin): 为 DSH Go 增加可选的 Codex 单聊历史恢复与只读跟随
- Author: `@ltmroberthk915` | Branch: `fix/go-codex-recovery`
- Touched files: `docs/codex-remote.md`, `packages/plugin/src/codex/desktop-activity.ts`, `packages/plugin/src/codex/domain.ts`, `packages/plugin/src/codex/history-reader.ts`, `packages/plugin/src/codex/peer-bridge.ts`, `packages/plugin/src/codex/rpc-handlers.ts`, `packages/plugin/src/codex/visible-drafts.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/hive/codex-observers.ts`, `packages/plugin/src/hive/codex-submissions.ts`, `packages/plugin/src/hive/feed.ts`, `packages/plugin/src/hive/history.ts`, `packages/plugin/src/hive/host.ts`, `packages/plugin/src/hive/not-live.ts`, `packages/plugin/src/service.ts`, _(+16 more)_

### #1114: fix(plugin): stabilize the Remote sidebar entry and preserve connections when returning to local workspaces
- Author: `@zzalancelot` | Branch: `codex/sidebar-back-keep-connection`
- Touched files: `docs/design/plugin/functional-design.md`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/footer-lane.ts`, `packages/plugin/src/client/header.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/status-stream.ts`, `packages/plugin/tests/client-connection-pool.test.ts`, `packages/plugin/tests/footer-lane.test.ts`, `packages/plugin/tests/status-stream.test.ts`, `packages/plugin/tests/workspace-selection-resume.test.ts`

## Hot-Zone Source Files (156)

- `apps/server/src/hosts-navigation.ts` (#1237)
- `apps/server/src/server.ts` (#1237)
- `apps/server/web/src/device-route.ts` (#1237)
- `apps/server/web/src/main.tsx` (#1237)
- `packages/app-core/App.tsx` (#1265, #1174)
- `packages/app-core/src/app/root-overlays.tsx` (#1174)
- `packages/app-core/src/app/route-screen-renderer.tsx` (#1266, #1265, #1174)
- `packages/app-core/src/app/use-navigation-stack.ts` (#1265)
- `packages/app-core/src/lib/navigation.ts` (#1266, #1265, #1174)
- `packages/app-core/src/lib/server-url.ts` (#1174)
- `packages/app-core/src/locales/de-DE.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/locales/en-US.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/locales/es-ES.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/locales/fr-FR.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/locales/ja-JP.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/locales/pt-BR.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/locales/ru-RU.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/locales/uk-UA.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/locales/zh-CN.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/locales/zh-TW.ts` (#1266, #1265, #1196, #1174)
- `packages/app-core/src/screens/about-screen.tsx` (#1265)
- `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx` (#1196)
- `packages/app-core/src/screens/bot/ds-bot-settings-screen.tsx` (#1265)
- `packages/app-core/src/screens/chat-appearance-screen.tsx` (#1265)
- `packages/app-core/src/screens/chat-screen.tsx` (#1266, #1196, #1174)
- `packages/app-core/src/screens/chat/messages.tsx` (#1196)
- `packages/app-core/src/screens/chat/new-session-actions.ts` (#1196)
- `packages/app-core/src/screens/chat/new-session-chrome.tsx` (#1196)
- `packages/app-core/src/screens/chat/pickers.tsx` (#1266)
- `packages/app-core/src/screens/chat/session-info.tsx` (#1266)
- `packages/app-core/src/screens/chat/styles.ts` (#1266, #1196)
- `packages/app-core/src/screens/chat/transcript-derivation.ts` (#1281)
- `packages/app-core/src/screens/chat/use-chat-transcript.ts` (#1281)
- `packages/app-core/src/screens/chat/use-session-ui-artifacts.ts` (#1281)
- `packages/app-core/src/screens/device-screens.tsx` (#1265)
- `packages/app-core/src/screens/diagnostics-screen.tsx` (#1265)
- `packages/app-core/src/screens/home-actions-menu.tsx` (#1266, #1174)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#1266, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-chrome.tsx` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-modals.tsx` (#1266, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-sections.ts` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#1266, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#1266, #1196, #1174)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-drag-reorder.ts` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/view-config-popover.tsx` (#1196)
- `packages/app-core/src/screens/host-sessions-drawer/workspace-section-chrome.tsx` (#1196)
- `packages/app-core/src/screens/host-switcher-sheet.tsx` (#1174)
- `packages/app-core/src/screens/server-profiles-sheet.tsx` (#1174)
- `packages/app-core/src/screens/settings-screen.tsx` (#1265, #1174)
- `packages/app-core/src/screens/settings/account-server-screen.tsx` (#1265)
- `packages/app-core/src/screens/settings/chat-settings-screen.tsx` (#1265)
- `packages/app-core/src/screens/settings/connection-security-screen.tsx` (#1265)
- `packages/app-core/src/screens/settings/network-details-screen.tsx` (#1265)
- `packages/app-core/src/screens/settings/notifications-screen.tsx` (#1265)
- `packages/app-core/src/screens/settings/settings-picker-screen.tsx` (#1265)
- `packages/app-core/src/screens/settings/settings-reads.ts` (#1265)
- `packages/app-core/src/screens/settings/storage-screen.tsx` (#1265)
- `packages/app-core/src/screens/settings/types.ts` (#1265)
- `packages/app-core/src/screens/setup-screens.tsx` (#1174)
- `packages/app-core/src/screens/usage-quota/drawer-quota-card.tsx` (#1266)
- `packages/app-core/src/screens/usage-quota/format.ts` (#1266)
- `packages/app-core/src/screens/usage-quota/quota-columns.tsx` (#1266)
- `packages/app-core/src/screens/usage-quota/quota-tube.tsx` (#1266)
- `packages/app-core/src/screens/usage-quota/usage-quota-screen.tsx` (#1266)
- `packages/app-core/src/services/browse-memory.ts` (#1174)
- `packages/app-core/src/services/codex-subagents.ts` (#1281)
- `packages/app-core/src/services/connection.ts` (#1266)
- `packages/app-core/src/services/device-directory.ts` (#1171)
- `packages/app-core/src/services/message-actions.ts` (#1152)
- `packages/app-core/src/services/remote-runtime.ts` (#1266)
- `packages/app-core/src/services/server-session-manager.ts` (#1174)
- `packages/app-core/src/services/storage.ts` (#1174, #1171)
- `packages/app-core/src/state/account-actions.ts` (#1266, #1174, #1171)
- `packages/app-core/src/state/account-effects.ts` (#1171)
- `packages/app-core/src/state/connection-actions.ts` (#1266, #1171)
- `packages/app-core/src/state/session-actions.ts` (#1196, #1152)
- `packages/app-core/src/state/session-runtime.ts` (#1171)
- `packages/app-core/src/state/store-state.ts` (#1266, #1196, #1174)
- `packages/app-core/src/state/store.ts` (#1266, #1174, #1171)
- `packages/app-core/src/state/ui-artifacts.ts` (#1281)
- `packages/app-core/src/state/usage-quota-store.ts` (#1266)
- `packages/app-core/src/state/workspace-actions.ts` (#1171)
- `packages/app-core/src/types.ts` (#1174)
- `packages/app-core/src/ui/brand-icons.tsx` (#1266)
- `packages/app-core/src/ui/components.tsx` (#1265)
- `packages/client-core/src/acp-client.ts` (#1208)
- `packages/client-core/src/index.ts` (#1266)
- `packages/client-core/src/usage-quota-client.ts` (#1266)
- `packages/plugin/src/acp/adapters/cursor-process.ts` (#1208)
- `packages/plugin/src/acp/adapters/isolated-process.ts` (#1208)
- `packages/plugin/src/acp/cursor-workspaces.ts` (#1208)
- `packages/plugin/src/acp/gateway.ts` (#1208)
- `packages/plugin/src/acp/virtual-catalog.ts` (#1208)
- `packages/plugin/src/client-connection.ts` (#1255)
- `packages/plugin/src/client-control.ts` (#1221, #1114)
- `packages/plugin/src/client-locale.ts` (#1258, #1255, #1237, #1221, #1114)
- `packages/plugin/src/client-runtime.ts` (#1255, #1221, #1114)
- `packages/plugin/src/client.ts` (#1221, #1114)
- `packages/plugin/src/client/federated-session-section.ts` (#1221)
- `packages/plugin/src/client/footer-lane.ts` (#1114)
- `packages/plugin/src/client/header.ts` (#1114)
- `packages/plugin/src/client/plugin-upgrade.ts` (#1255)
- `packages/plugin/src/client/settings.ts` (#1255)
- `packages/plugin/src/client/shell.ts` (#1255, #1221, #1114)
- `packages/plugin/src/client/types.ts` (#1255, #1221, #1114)
- `packages/plugin/src/client/workspaces.ts` (#1237, #1221, #1114)
- `packages/plugin/src/codex/desktop-activity.ts` (#1151)
- `packages/plugin/src/codex/domain.ts` (#1266, #1151)
- `packages/plugin/src/codex/history-reader.ts` (#1151)
- `packages/plugin/src/codex/peer-bridge.ts` (#1151)
- `packages/plugin/src/codex/rpc-handlers.ts` (#1151)
- `packages/plugin/src/codex/visible-drafts.ts` (#1151)
- `packages/plugin/src/config.ts` (#1255, #1221)
- `packages/plugin/src/connection-controller.ts` (#1255, #1152)
- `packages/plugin/src/control-runtime.ts` (#1255, #1221)
- `packages/plugin/src/dsh-web-host.ts` (#1278)
- `packages/plugin/src/exec-host-workspace.ts` (#1264)
- `packages/plugin/src/federated-sessions.ts` (#1221)
- `packages/plugin/src/harness-carrier-compat.ts` (#1264)
- `packages/plugin/src/harness-remote-bridge.ts` (#1264, #1151)
- `packages/plugin/src/hive/codex-observers.ts` (#1151)
- `packages/plugin/src/hive/codex-submissions.ts` (#1151)
- `packages/plugin/src/hive/dsh.ts` (#1270)
- `packages/plugin/src/hive/feed.ts` (#1151)
- `packages/plugin/src/hive/history.ts` (#1151)
- `packages/plugin/src/hive/host.ts` (#1270, #1254, #1151)
- `packages/plugin/src/hive/not-live.ts` (#1151)
- `packages/plugin/src/hive/room.ts` (#1254)
- `packages/plugin/src/idle-upgrade.ts` (#1255)
- `packages/plugin/src/index.ts` (#1264, #1255)
- `packages/plugin/src/plugin-self-update.ts` (#1255)
- `packages/plugin/src/relay-session-queue.ts` (#1152)
- `packages/plugin/src/remote-upload-client.ts` (#1258)
- `packages/plugin/src/rpc-router/options.ts` (#1266)
- `packages/plugin/src/rpc-router/routes-features.ts` (#1266)
- `packages/plugin/src/rpc-router/transport-describe.ts` (#1266)
- `packages/plugin/src/rpc-router/types.ts` (#1266)
- `packages/plugin/src/server-connection.ts` (#1279, #1255, #1152)
- `packages/plugin/src/service.ts` (#1266, #1264, #1255, #1151)
- `packages/plugin/src/status-stream.ts` (#1114)
- `packages/plugin/src/typert-gateway-switch.ts` (#1221)
- `packages/plugin/src/types.ts` (#1152)
- `packages/plugin/src/update-check.ts` (#1255)
- `packages/plugin/src/usage-quota.ts` (#1266)
- `packages/plugin/src/workspace-git.ts` (#1264)
- `packages/plugin/src/workspace-turn-diff.ts` (#1264)
- `packages/plugin/src/workspace-upload-authority.ts` (#1264)
- `packages/plugin/src/workspace-upload-budget.ts` (#1264)
- `packages/plugin/src/workspace-upload.ts` (#1264)
- `packages/protocol/fixtures/protocol/v1/manifest.json` (#1266)
- `packages/protocol/fixtures/protocol/v1/negotiation/usage-quota.json` (#1266)
- `packages/protocol/src/index.ts` (#1266)
- `packages/protocol/src/usage-quota.ts` (#1266)
- `packages/webrtc/src/serial-send.ts` (#1152)

## Recent Open Upstream Issues (Top 30)

- #1282: [Bug]: 跨设备模型共享把支持图片的模型声明为纯文本，借用端发送图片被拒（MODEL_DOES_NOT_SUPPORT_IMAGES） [area: host, area: plugins, bug, compatibility, status: upstream]
- #1280: [Bug]: [Bug][Android] 切到 LAN 热点 Wi-Fi 后连不上，主机日志收不到新的连接请求；亮屏后也不恢复，必须重启 App（0.6.13） [area: connection, area: host, bug, compatibility, platform: android, status: upstream]
- #1276: [Bug]: Relay 会话频繁静默断开：386 次连接全部中断、Relay 中位寿命 5 分钟、TURN 候选始终为 0 [area: connection, area: host, area: plugins, area: server, bug, compatibility]
- #1275: [Feature]: 支持「在新窗口打开远端」，让官方桌面端本地会话与远端控制并行 [area: host, area: plugins, area: ui, compatibility, enhancement]
- #1272: [Feature]: Show terminals opened by the agent through Remote, read-only first [area: host, area: plugins, compatibility, enhancement, security]
- #1269: [Bug]: [显示] 自建 Server 空 STUN/TURN 时，Android 客户端的 LAN 直连在 Host 端显示为 "P2P" [area: connection, area: host, area: plugins, bug, compatibility]
- #1267: [Bug]: Remote Codex session creation fails with "Agent operation could not be confirmed." when multiple project roots exist (choose-workspace swallowed) [area: host, area: plugins, bug, compatibility]
- #1260: [Feature]: 设置页整理 [area: ui, enhancement, platform: android, platform: ios]
- #1246: [Bug]: DSH 0.3.0-rc.4 下 Remote Web 打开工作区文件失败：workspaceFiles/readBytes 仍发送 range，Host 要求 options [area: host, bug, compatibility, platform: web, status: needs-info]
- #1241: [Bug]: [Android][OPPO] 亮屏切后台约 5 秒被 Hans 冻结进程，LAN WebRTC 约 18 秒后断开（0.6.13，前台服务已运行，Relay 对照存活） [area: connection, area: host, bug, compatibility, platform: android, status: upstream]
- #1233: [Bug]: DSH Go 手机端建群发送 members[]，主机只接受 agents，返回 room-open.agents/invalid_type [area: host, area: plugins, bug, compatibility, platform: android, status: upstream]
- #1231: [Bug]: 本地 Web 工作台点击「管理设备」显示 AUTH_INVALID，单主机空状态易误解 [area: host, area: server, area: ui, bug, platform: web]
- #1228: 运维模式显示 ~/ 会话时，终端触发工作区路径拒绝 [area: host, area: ui, bug, compatibility, platform: web]
- #1202: [Feature]: Windows Host 支持 WSL 里的 ACP 后端（如 WSL 中的 Hermes），供 DSH Go 使用 [area: host, area: plugins, compatibility, enhancement]
- #1197: [Bug]: React Native App 平板体验问题梳理（竖屏布局、双栏覆盖、外部键盘与内容查看器） [accessibility, area: ui, bug, platform: android, platform: ios]
- #1195: [P1] 实验 Relay 自适应流量控制与动态发送窗口 [area: connection, area: host, area: server, compatibility, enhancement, performance]
- #1194: [P1] 长会话流式更新仅重算当前轮，建立性能基线并验证结果一致性 [area: ui, enhancement, performance, platform: android, platform: ios]
- #1193: [P0] 重连后恢复多 Agent 运行快照与 Attention Inbox [area: host, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1192: [P0] 移动端回到前台后验证端到端连接活性并恢复失效链路 [area: connection, enhancement, platform: android, platform: ios]
- #1191: [P0] 统一会话消息合并规则（Ledger），补齐迟到历史与流式覆盖回归 [area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1190: [P1][性能] 长会话流式增量计算、移动端基线与 Relay 自适应窗口实验 [area: connection, area: host, area: server, area: ui, compatibility, enhancement, performance, platform: android, platform: ios]
- #1189: [P0][可靠性] 防止迟到历史覆盖实时消息，恢复前台连接和多 Agent 运行状态 [area: connection, area: host, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1180: [确认] 远程会话审批被第三方镜像客户端已答后，原生审批 UI 是否仍会保留/二次弹卡？ [area: host, area: plugins, area: ui, compatibility, question]
- #1176: [Feature]: 希望添加类型dsh-go页面的原生插件使用 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1172: [Feature]: Host 插件连接改为「启动完成后空闲再连 + 指数退避」，避免开机阶段占用启动窗口 [area: connection, area: host, enhancement, performance]
- #1170: [Bug]: 移动端换账号重新登录后，已移除主机的工作区收藏和最近连接状态仍有残留 [area: ui, bug, platform: android, platform: ios]
- #1167: [Bug]: 通过 Remote 访问时 Timeline 讨论无法发送，点「发送给智能体」提示「未能确认是否保存」 [area: host, area: plugins, bug, compatibility, platform: web]
- #1166: [Feature]: Host 单端配置自建 Relay，App 和 Web 通过现有加密连接协商切换 [area: connection, area: host, area: server, compatibility, enhancement, platform: android, platform: ios, platform: web, security]
- #186: [Proposal] 建立 ds-harness-remote 自有的 Remote Plugin 体系 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: web]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
