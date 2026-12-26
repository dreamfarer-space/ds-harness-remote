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
| `apps/android` | #1107 |
| `apps/harmony` | #1107 |
| `apps/ios` | #1107 |
| `apps/ios/ios` | #1107 |
| `apps/server` | #1009 |
| `apps/server/src` | #1009 |
| `cordis.patch.yml` | #1107 |
| `dsh-plugin.json` | #1107 |
| `package.json` | #1107 |
| `packages/app-core` | #1174, #1107 |
| `packages/app-core/src` | #1174 |
| `packages/app-core/src/app` | #1174 |
| `packages/app-core/src/lib` | #1184, #1174 |
| `packages/app-core/src/locales` | #1184, #1174, #1147, #1009 |
| `packages/app-core/src/screens` | #1184, #1174, #1147, #1120, #1009 |
| `packages/app-core/src/services` | #1184, #1174, #1171, #1147, #1126, #1009 |
| `packages/app-core/src/state` | #1184, #1174, #1171 |
| `packages/client-core/src` | #1184, #1126, #1009 |
| `packages/p2p` | #1107 |
| `packages/p2p/src` | #1148 |
| `packages/plugin` | #1107 |
| `packages/plugin/src` | #1184, #1169, #1168, #1164, #1152, #1151, #1148, #1114, #1107, #1009 |
| `packages/plugin/src/acp` | #1184 |
| `packages/plugin/src/client` | #1114, #1107 |
| `packages/plugin/src/codex` | #1151, #1126 |
| `packages/plugin/src/hive` | #1154, #1151 |
| `packages/protocol` | #1009 |
| `packages/protocol/src` | #1009 |
| `packages/tui` | #1107 |
| `packages/webrtc/src` | #1152 |

## Active Upstream Open PRs (16)

### #1184: fix(acp): 修复 React Native 中 OpenCode 会话目录、续聊、历史状态与能力同步
- Author: `@gcnyin` | Branch: `fix/opencode-mobile-catalog-pagination`
- Touched files: `docs/acp-remote.md`, `docs/protocol.md`, `packages/app-core/src/lib/workspace-key.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/services/acp-backends.ts`, _(+22 more)_

### #1174: feat(app-core): 支持多Server配置和切换
- Author: `@canghai666x` | Branch: `feat/multi-server-profiles`
- Touched files: `packages/app-core/App.tsx`, `packages/app-core/src/app/root-overlays.tsx`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/lib/server-url.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, _(+23 more)_

### #1171: fix(app-core): 清理已移除主机的工作区收藏及最近连接状态
- Author: `@kasnars` | Branch: `fix/mobile-remembered-host-cleanup`
- Touched files: `packages/app-core/src/services/device-directory.ts`, `packages/app-core/src/state/account-actions.ts`, `packages/app-core/src/state/account-effects.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store.ts`, `packages/app-core/src/state/workspace-actions.ts`, `packages/app-core/tests/account-workspace-cleanup.test.ts`, `packages/app-core/tests/device-directory.test.ts`, `packages/app-core/tests/error-banner.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/app-core/tests/state-operation-isolation.test.ts`

### #1169: fix(plugin): forward Timeline edit RPC over Remote (#1167)
- Author: `@karlmoriaty` | Branch: `fix/timeline-edit-remote-forward`
- Touched files: `packages/plugin/src/plugin-http-policy.ts`, `packages/plugin/src/plugin-http.ts`, `packages/plugin/src/remote-rpc-plugins.ts`, `packages/plugin/tests/plugin-http.test.ts`, `packages/plugin/tests/plugin-route-client.test.ts`

### #1168: fix(plugin): keep localized Hyper-V switch as sole LAN uplink (#1165)
- Author: `@karlmoriaty` | Branch: `fix/hyperv-virtual-switch-egress`
- Touched files: `packages/plugin/src/werift-rtc.ts`, `packages/plugin/tests/werift-rtc.test.ts`

### #1164: fix(plugin): 修复 Windows 宿主读取 WSL 工作区图片报 outside-root
- Author: `@IosephusChen` | Branch: `fix/wsl-workspace-file-paths`
- Touched files: `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/workspace-file-policy.ts`, `packages/plugin/tests/workspace-wsl-path.test.ts`

### #1154: fix(plugin): follow the directly connected Hive node (#1127)
- Author: `@RamiNoodle733` | Branch: `fix/hive-direct-owner-discovery`
- Touched files: `docs/protocol.md`, `packages/plugin/src/hive/feed.ts`, `packages/plugin/src/hive/neighbours.ts`, `packages/plugin/tests/hive-guest.test.ts`, `packages/plugin/tests/hive.test.ts`

### #1152: perf(plugin): 中继重连时优先发送会话首屏与上翻历史
- Author: `@ltmroberthk915` | Branch: `fix/go-relay-recovery`
- Touched files: `docs/protocol.md`, `packages/plugin/src/connection-controller.ts`, `packages/plugin/src/relay-session-queue.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/types.ts`, `packages/plugin/tests/relay-session-queue.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/webrtc/src/serial-send.ts`, `packages/webrtc/tests/serial-send.test.ts`

### #1151: feat(plugin): 为 DSH Go 增加可选的 Codex 单聊历史恢复与只读跟随
- Author: `@ltmroberthk915` | Branch: `fix/go-codex-recovery`
- Touched files: `docs/codex-remote.md`, `packages/plugin/src/codex/desktop-activity.ts`, `packages/plugin/src/codex/domain.ts`, `packages/plugin/src/codex/history-reader.ts`, `packages/plugin/src/codex/peer-bridge.ts`, `packages/plugin/src/codex/rpc-handlers.ts`, `packages/plugin/src/codex/visible-drafts.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/hive/codex-observers.ts`, `packages/plugin/src/hive/codex-submissions.ts`, `packages/plugin/src/hive/feed.ts`, `packages/plugin/src/hive/history.ts`, `packages/plugin/src/hive/host.ts`, `packages/plugin/src/hive/not-live.ts`, `packages/plugin/src/service.ts`, _(+14 more)_

### #1148: fix(p2p): 释放终止的 RTC 连接，避免中继建连阻塞控制通道
- Author: `@ltmroberthk915` | Branch: `fix/go-rtc-recovery`
- Touched files: `packages/p2p/src/rtc-data-channel.ts`, `packages/p2p/tests/rtc-data-channel.test.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/plugin/tests/werift-rtc.test.ts`

### #1147: feat(app-core): add static HTML workspace file preview
- Author: `@rong5690001` | Branch: `feat/android-html-preview`
- Touched files: `apps/android/README.md`, `docs/design/DESIGN.md`, `packages/app-core/AGENTS.md`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/html-preview.tsx`, `packages/app-core/src/screens/workspace-file-viewer.tsx`, _(+3 more)_

### #1126: fix(codex): list writer-locked and CLI/exec-lineage threads across remote clients
- Author: `@gongfpp` | Branch: `fix/1125-thread-list-full-visibility`
- Touched files: `packages/app-core/src/services/codex.ts`, `packages/app-core/tests/codex.test.ts`, `packages/client-core/src/codex-client.ts`, `packages/client-core/tests/codex-client.test.ts`, `packages/plugin/src/codex/rpc-handlers.ts`, `packages/plugin/src/codex/thread-pages.ts`, `packages/plugin/src/codex/virtual-catalog.ts`, `packages/plugin/src/codex/workspace-authority.ts`, `packages/plugin/tests/codex-domain.test.ts`, `packages/plugin/tests/codex-subsystems.test.ts`, `packages/plugin/tests/hive.test.ts`

### #1120: feat(app-core): 增强会话列表 5 态语义化状态指示（手机与平板通用）
- Author: `@canghai666x` | Branch: `feat/session-row-status-indicator`
- Touched files: `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx`, `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx`, `packages/app-core/src/screens/host-sessions-drawer/styles.ts`, `packages/app-core/src/screens/host-sessions-drawer/types.ts`

### #1114: fix(plugin): stabilize the Remote sidebar entry and preserve connections when returning to local workspaces
- Author: `@zzalancelot` | Branch: `codex/sidebar-back-keep-connection`
- Touched files: `docs/design/plugin/functional-design.md`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/footer-lane.ts`, `packages/plugin/src/client/header.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/status-stream.ts`, `packages/plugin/tests/client-connection-pool.test.ts`, `packages/plugin/tests/footer-lane.test.ts`, `packages/plugin/tests/status-stream.test.ts`, `packages/plugin/tests/workspace-selection-resume.test.ts`

### #1107: feat(plugin): aggregate remote sessions and optional non-DSH workspaces
- Author: `@Railhz` | Branch: `feat/session-aggregation`
- Touched files: `README.md`, `apps/android/app.json`, `apps/android/package.json`, `apps/harmony/AppScope/app.json5`, `apps/harmony/entry/src/main/ets/net/ServerApi.ets`, `apps/ios/app.json`, `apps/ios/ios/DSHRemote.xcodeproj/project.pbxproj`, `apps/ios/ios/DSHRemote/Info.plist`, `apps/ios/package.json`, `cordis.patch.yml`, `docs/CHANGELOG.md`, `docs/session-aggregation.md`, `docs/session-aggregation.zh.md`, `dsh-plugin.json`, `package.json`, _(+24 more)_

### #1009: feat(server): add configurable TURN/Relay upload limit
- Author: `@Yubiao-Li` | Branch: `feat/server-configurable-relay-upload-limit`
- Touched files: `apps/server/.env.example`, `apps/server/README.md`, `apps/server/README.zh.md`, `apps/server/compose.yaml`, `apps/server/src/config.ts`, `apps/server/src/gateway.ts`, `apps/server/src/main.ts`, `apps/server/src/server.ts`, `apps/server/tests/server.test.ts`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, _(+42 more)_

## Hot-Zone Source Files (145)

- `apps/android/app.json` (#1107)
- `apps/android/package.json` (#1107)
- `apps/harmony/AppScope/app.json5` (#1107)
- `apps/harmony/entry/src/main/ets/net/ServerApi.ets` (#1107)
- `apps/ios/app.json` (#1107)
- `apps/ios/ios/DSHRemote.xcodeproj/project.pbxproj` (#1107)
- `apps/ios/ios/DSHRemote/Info.plist` (#1107)
- `apps/ios/package.json` (#1107)
- `apps/server/.env.example` (#1009)
- `apps/server/compose.yaml` (#1009)
- `apps/server/src/config.ts` (#1009)
- `apps/server/src/gateway.ts` (#1009)
- `apps/server/src/main.ts` (#1009)
- `apps/server/src/server.ts` (#1009)
- `cordis.patch.yml` (#1107)
- `dsh-plugin.json` (#1107)
- `package.json` (#1107)
- `packages/app-core/App.tsx` (#1174)
- `packages/app-core/package.json` (#1107)
- `packages/app-core/src/app/root-overlays.tsx` (#1174)
- `packages/app-core/src/app/route-screen-renderer.tsx` (#1174)
- `packages/app-core/src/lib/navigation.ts` (#1174)
- `packages/app-core/src/lib/server-url.ts` (#1174)
- `packages/app-core/src/lib/workspace-key.ts` (#1184)
- `packages/app-core/src/locales/de-DE.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/locales/en-US.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/locales/es-ES.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/locales/fr-FR.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/locales/ja-JP.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/locales/pt-BR.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/locales/ru-RU.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/locales/uk-UA.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/locales/zh-CN.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/locales/zh-TW.ts` (#1184, #1174, #1147, #1009)
- `packages/app-core/src/screens/chat-files.ts` (#1009)
- `packages/app-core/src/screens/chat-screen.tsx` (#1184, #1174, #1009)
- `packages/app-core/src/screens/chat/use-chat-attachments.ts` (#1009)
- `packages/app-core/src/screens/home-actions-menu.tsx` (#1174)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#1174, #1120)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-chrome.tsx` (#1174)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-modals.tsx` (#1174)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#1174, #1120)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#1174, #1120)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#1174, #1120)
- `packages/app-core/src/screens/host-switcher-sheet.tsx` (#1174)
- `packages/app-core/src/screens/html-preview.tsx` (#1147)
- `packages/app-core/src/screens/server-profiles-sheet.tsx` (#1174)
- `packages/app-core/src/screens/settings-screen.tsx` (#1174)
- `packages/app-core/src/screens/setup-screens.tsx` (#1174)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#1147, #1009)
- `packages/app-core/src/screens/workspace-files-panel.tsx` (#1009)
- `packages/app-core/src/services/acp-backends.ts` (#1184)
- `packages/app-core/src/services/browse-memory.ts` (#1174)
- `packages/app-core/src/services/codex.ts` (#1126)
- `packages/app-core/src/services/connection.ts` (#1184, #1009)
- `packages/app-core/src/services/cursor.ts` (#1184)
- `packages/app-core/src/services/device-directory.ts` (#1171)
- `packages/app-core/src/services/html-preview.ts` (#1147)
- `packages/app-core/src/services/inbound-share-apply.ts` (#1009)
- `packages/app-core/src/services/remote-runtime.ts` (#1184)
- `packages/app-core/src/services/server-session-manager.ts` (#1174)
- `packages/app-core/src/services/storage.ts` (#1174)
- `packages/app-core/src/services/workspace-file-preview.ts` (#1147)
- `packages/app-core/src/state/account-actions.ts` (#1174, #1171)
- `packages/app-core/src/state/account-effects.ts` (#1171)
- `packages/app-core/src/state/acp-reconcile.ts` (#1184)
- `packages/app-core/src/state/connection-actions.ts` (#1184, #1171)
- `packages/app-core/src/state/event-reducer.ts` (#1184)
- `packages/app-core/src/state/session-actions.ts` (#1184)
- `packages/app-core/src/state/session-runtime.ts` (#1184, #1171)
- `packages/app-core/src/state/store-state.ts` (#1184, #1174)
- `packages/app-core/src/state/store.ts` (#1184, #1174, #1171)
- `packages/app-core/src/state/workspace-actions.ts` (#1184, #1171)
- `packages/app-core/src/types.ts` (#1174)
- `packages/client-core/src/acp-client.ts` (#1184)
- `packages/client-core/src/codex-client.ts` (#1126)
- `packages/client-core/src/remote-gateway.ts` (#1009)
- `packages/client-core/src/workspace-download.ts` (#1009)
- `packages/p2p/package.json` (#1107)
- `packages/p2p/src/rtc-data-channel.ts` (#1148)
- `packages/plugin/cordis.patch.yml` (#1107)
- `packages/plugin/dsh-plugin.json` (#1107)
- `packages/plugin/package.json` (#1107)
- `packages/plugin/src/acp/adapters/cursor-process.ts` (#1184)
- `packages/plugin/src/acp/adapters/opencode-process.ts` (#1184)
- `packages/plugin/src/acp/gateway.ts` (#1184)
- `packages/plugin/src/acp/history-events.ts` (#1184)
- `packages/plugin/src/client-capabilities.ts` (#1009)
- `packages/plugin/src/client-control.ts` (#1114, #1107)
- `packages/plugin/src/client-locale.ts` (#1114, #1107)
- `packages/plugin/src/client-runtime-contract.ts` (#1009)
- `packages/plugin/src/client-runtime.ts` (#1114, #1107, #1009)
- `packages/plugin/src/client.ts` (#1114, #1107)
- `packages/plugin/src/client/federated-session-section.ts` (#1107)
- `packages/plugin/src/client/footer-lane.ts` (#1114)
- `packages/plugin/src/client/header.ts` (#1114)
- `packages/plugin/src/client/shell.ts` (#1114, #1107)
- `packages/plugin/src/client/types.ts` (#1114, #1107)
- `packages/plugin/src/client/workspaces.ts` (#1114, #1107)
- `packages/plugin/src/codex/desktop-activity.ts` (#1151)
- `packages/plugin/src/codex/domain.ts` (#1151)
- `packages/plugin/src/codex/history-reader.ts` (#1151)
- `packages/plugin/src/codex/peer-bridge.ts` (#1151)
- `packages/plugin/src/codex/rpc-handlers.ts` (#1151, #1126)
- `packages/plugin/src/codex/thread-pages.ts` (#1126)
- `packages/plugin/src/codex/virtual-catalog.ts` (#1126)
- `packages/plugin/src/codex/visible-drafts.ts` (#1151)
- `packages/plugin/src/codex/workspace-authority.ts` (#1126)
- `packages/plugin/src/config.ts` (#1107)
- `packages/plugin/src/connection-controller.ts` (#1152, #1009)
- `packages/plugin/src/control-runtime.ts` (#1107)
- `packages/plugin/src/federated-sessions.ts` (#1107)
- `packages/plugin/src/harness-remote-bridge.ts` (#1164, #1151, #1009)
- `packages/plugin/src/hive/codex-observers.ts` (#1151)
- `packages/plugin/src/hive/codex-submissions.ts` (#1151)
- `packages/plugin/src/hive/feed.ts` (#1154, #1151)
- `packages/plugin/src/hive/history.ts` (#1151)
- `packages/plugin/src/hive/host.ts` (#1151)
- `packages/plugin/src/hive/neighbours.ts` (#1154)
- `packages/plugin/src/hive/not-live.ts` (#1151)
- `packages/plugin/src/plugin-http-policy.ts` (#1169)
- `packages/plugin/src/plugin-http.ts` (#1169)
- `packages/plugin/src/relay-session-queue.ts` (#1152)
- `packages/plugin/src/remote-file-upload.ts` (#1009)
- `packages/plugin/src/remote-rpc-plugins.ts` (#1169)
- `packages/plugin/src/remote-typert-gateway.ts` (#1009)
- `packages/plugin/src/remote-upload-client.ts` (#1009)
- `packages/plugin/src/server-connection.ts` (#1152, #1148, #1009)
- `packages/plugin/src/service.ts` (#1184, #1151, #1009)
- `packages/plugin/src/status-stream.ts` (#1114)
- `packages/plugin/src/typert-gateway-switch.ts` (#1107)
- `packages/plugin/src/types.ts` (#1152, #1009)
- `packages/plugin/src/version.ts` (#1107)
- `packages/plugin/src/virtual-peer-transfer.ts` (#1009)
- `packages/plugin/src/werift-rtc.ts` (#1168)
- `packages/plugin/src/workspace-file-policy.ts` (#1164)
- `packages/plugin/src/workspace-transfer-limits.ts` (#1009)
- `packages/plugin/src/workspace-upload.ts` (#1009)
- `packages/protocol/fixtures/protocol/v1/control/connect.json` (#1009)
- `packages/protocol/package.json` (#1009)
- `packages/protocol/src/format.ts` (#1009)
- `packages/protocol/src/index.ts` (#1009)
- `packages/tui/package.json` (#1107)
- `packages/webrtc/src/serial-send.ts` (#1152)

## Recent Open Upstream Issues (Top 30)

- #1188: [Bug]: OpenCode 新建会话时 AgentAcpClient 回显请求的 plan 模式，实际回读为 build [area: connection, area: host, area: plugins, bug, compatibility]
- #1187: [Bug]: RN 刷新 OpenCode 目录后，未发过消息的空会话以时间戳标题出现在列表和搜索中 [area: plugins, area: ui, bug, platform: android, platform: ios]
- #1186: [Bug]: OpenCode v2 仅支持 stdio 时 Host 仍声明可归档，RN 确认后必然失败 [area: host, area: plugins, area: ui, bug, compatibility, platform: android, platform: ios]
- #1185: [Bug]: OpenCode 中断后的部分回复在 RN 重新加载历史时被标为已完成 [area: host, area: plugins, area: ui, bug, compatibility, platform: android, platform: ios]
- #1183: [Bug]: React Native 的 OpenCode 工作区只显示前 100 条会话，刷新后较早的置顶会话也会消失 [area: plugins, area: ui, bug, platform: android, platform: ios]
- #1181: [Bug/噪声] 客户端在 loopback / macOS 桌面页面上仍会请求 /__remote/lan-status 并产生 404 [area: host, area: plugins, bug, platform: web]
- #1180: [确认] 远程会话审批被第三方镜像客户端已答后，原生审批 UI 是否仍会保留/二次弹卡？ [area: host, area: plugins, area: ui, compatibility, question]
- #1177: [Feature]: 进行中的目标增加暂停恢复功能 [area: ui, enhancement, platform: android, platform: ios]
- #1176: [Feature]: 希望添加类型dsh-go页面的原生插件使用 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1175: [Bug]: DSH_SERVER_P2P_ENABLED=0 仍通告 transport.lan / transport.p2p 并允许 WebRTC 直连 [area: connection, area: server, bug, documentation]
- #1172: [Feature]: Host 插件连接改为「启动完成后空闲再连 + 指数退避」，避免开机阶段占用启动窗口 [area: connection, area: host, enhancement, performance]
- #1170: [Bug]: 移动端换账号重新登录后，已移除主机的工作区收藏和最近连接状态仍有残留 [area: ui, bug, platform: android, platform: ios]
- #1167: [Bug]: 通过 Remote 访问时 Timeline 讨论无法发送，点「发送给智能体」提示「未能确认是否保存」 [area: host, area: plugins, bug, compatibility, platform: web]
- #1166: [Feature]: Host 单端配置自建 Relay，App 和 Web 通过现有加密连接协商切换 [area: connection, area: host, area: server, compatibility, enhancement, platform: android, platform: ios, platform: web, security]
- #1165: [Bug]: 使用虚拟交换机作为网络出口时，LAN无法握手 [area: connection, area: host, bug, compatibility]
- #1145: [Bug]: P2P 模式大响应/流式事件导致队头阻塞，stream.open 约 15 秒超时 [area: connection, area: host, bug, compatibility, performance]
- #1138: [Feature/UX] Computer Use 本地审批被拦下时，请向远程客户端同步只读的「等待主机确认」状态 [area: host, area: ui, compatibility, enhancement, security]
- #1133: [Feature]: 保存多个 Server 配置，并支持在自建 Server 与托管 Server 之间快速切换 [area: connection, area: ui, enhancement, platform: android, platform: ios]
- #1131: [Bug]: 0.6.12 仍在 Android/Relay 下因并发 session/list 背压反复断线（#766 回归） [area: connection, area: host, bug, compatibility, performance, platform: android, status: upstream]
- #1130: [Feature]: 允许本机显式信任已登记的工作区根目录，解决 home 工作区与外部 Agent 路径守卫冲突 [area: host, area: plugins, compatibility, enhancement, security]
- #1129: [Bug]: 直连外部 Agent 新对话打开即被判为已停止：同一认证连接上的后续 AgentChannel 被误当作 hiveOnly 访客 [area: host, area: plugins, bug, compatibility]
- #1128: [Feature]: 同一账号下支持服务端强制的设备单向控制权限（全控 / 仅被控）与多控制端授权 [area: host, area: server, area: ui, enhancement, security]
- #1127: [Bug]: Hive 房间由 dsh-Go 桌面端创建时，能添加远端 DSH，但远端收不到用户消息 [area: host, area: plugins, bug, compatibility]
- #1125: [Codex] thread/list default view hides writer-locked threads and exec/CLI-lineage sessions from remote clients (pass useStateDbOnly: true + full sourceKinds) [area: host, area: plugins, bug, compatibility]
- #1123: [Feature]: 公司受限网络下 relay 分配 100% 命中不可达节点（*.r2049.cn 被防火墙拦截），希望支持多中继候选或中继偏好 [area: connection, area: host, area: server, compatibility, enhancement]
- #1108: [Bug]: "system/message" carries non-JSON-serializable data on DSH 0.3.0-rc.4 [area: host, bug, compatibility]
- #1100: [Bug] Self-hosted Server: Host remains MEMBERSHIP_REQUIRED after device removal and re-login [area: connection, area: server, bug]
- #1084: [Bug]: Desktop Remote mode still freezes after #1079: endpoint is not allowed and UI unresponsive over TURN, P2P and pure Relay
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
