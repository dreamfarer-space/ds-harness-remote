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
| `packages/app-core` | #1107 |
| `packages/app-core/src/screens` | #1137, #1120, #1009 |
| `packages/app-core/src/services` | #1137, #1126, #1009 |
| `packages/app-core/src/state` | #1137, #1134 |
| `packages/client-core/src` | #1126, #1009 |
| `packages/p2p` | #1107 |
| `packages/plugin` | #1107 |
| `packages/plugin/src` | #1142, #1139, #1122, #1121, #1119, #1118, #1117, #1114, #1107, #1009 |
| `packages/plugin/src/acp` | #1142 |
| `packages/plugin/src/agent-manager` | #1142 |
| `packages/plugin/src/client` | #1142, #1119, #1118, #1114, #1113, #1107 |
| `packages/plugin/src/codex` | #1126 |
| `packages/plugin/src/hive` | #1135 |
| `packages/protocol` | #1009 |
| `packages/protocol/src` | #1009 |
| `packages/tui` | #1107 |

## Active Upstream Open PRs (16)

### #1142: refactor(plugin): 移除远端 Agent 工作台
- Author: `@gcnyin` | Branch: `refactor/remove-remote-workbench`
- Touched files: `docs/remote-tools.md`, `packages/plugin/src/acp/image-content.ts`, `packages/plugin/src/acp/virtual-harness.ts`, `packages/plugin/src/acp/virtual-workspace-sessions.ts`, `packages/plugin/src/agent-manager/events.ts`, `packages/plugin/src/agent-manager/install.ts`, `packages/plugin/src/agent-manager/math.ts`, `packages/plugin/src/agent-manager/mermaid.ts`, `packages/plugin/src/agent-manager/model.ts`, `packages/plugin/src/agent-manager/service.ts`, `packages/plugin/src/agent-manager/stream.ts`, `packages/plugin/src/agent-manager/syntax.ts`, `packages/plugin/src/agent-manager/ui/command-palette.ts`, `packages/plugin/src/agent-manager/ui/composer.ts`, `packages/plugin/src/agent-manager/ui/header.ts`, _(+31 more)_

### #1139: perf(plugin): bound native RTC helper IPC writes
- Author: `@luojiyin1987` | Draft: yes | Branch: `perf/native-rtc-helper-ipc-backpressure`
- Touched files: `packages/plugin/src/native-rtc-helper.ts`, `packages/plugin/tests/native-rtc-ipc-backpressure.test.ts`

### #1137: perf(app-core): reuse transcript layout, turn usage, search counts and preview encoding across deltas
- Author: `@zzalancelot` | Branch: `perf/app-core-chat-transcript-reuse`
- Touched files: `packages/app-core/src/screens/chat-process.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/chat-search.ts`, `packages/app-core/src/screens/chat/transcript-chunks.ts`, `packages/app-core/src/screens/chat/use-chat-transcript.ts`, `packages/app-core/src/screens/chat/use-session-ui-artifacts.ts`, `packages/app-core/src/services/workspace-file-preview.ts`, `packages/app-core/src/state/event-reducer.ts`, `packages/app-core/src/state/message-helpers.ts`, `packages/app-core/src/state/ui-artifacts.ts`, `packages/app-core/tests/chat-process.test.ts`, `packages/app-core/tests/chat-scroll-follow-intent.test.ts`, `packages/app-core/tests/event-reducer.test.ts`, `packages/app-core/tests/high-contrast-visuals.test.ts`, `packages/app-core/tests/markdown-incremental-parse.test.ts`, _(+2 more)_

### #1135: fix(plugin): accept DSH agent-instructions context in hive
- Author: `@jsntcheng` | Branch: `fix/hive-dsh-agent-instructions`
- Touched files: `packages/plugin/src/hive/dsh.ts`, `packages/plugin/tests/hive-dsh.test.ts`

### #1134: fix(app-core): keep blank ACP sessions idle on startup frames (#1132)
- Author: `@karlmoriaty` | Branch: `fix/acp-replayed-frame-running-state`
- Touched files: `packages/app-core/src/state/session-event-actions.ts`, `packages/app-core/tests/acp-parity.test.ts`

### #1126: fix(codex): list writer-locked and CLI/exec-lineage threads across remote clients
- Author: `@gongfpp` | Branch: `fix/1125-thread-list-full-visibility`
- Touched files: `packages/app-core/src/services/codex.ts`, `packages/app-core/tests/codex.test.ts`, `packages/client-core/src/codex-client.ts`, `packages/client-core/tests/codex-client.test.ts`, `packages/plugin/src/codex/rpc-handlers.ts`, `packages/plugin/src/codex/thread-pages.ts`, `packages/plugin/tests/codex-domain.test.ts`, `packages/plugin/tests/codex-subsystems.test.ts`, `packages/plugin/tests/hive.test.ts`

### #1122: fix(plugin): 避免重试时复用已取消的历史读取
- Author: `@rioyu123` | Branch: `fix/retry-cancelled-history-reads`
- Touched files: `packages/plugin/src/session-history-cache.ts`, `packages/plugin/tests/session-history-cache.test.ts`

### #1121: fix(plugin): 加载会话历史时避免新连接复用旧快照
- Author: `@rioyu123` | Branch: `fix/keep-reconnected-session-snapshots-stale`
- Touched files: `packages/plugin/src/session-history-cache.ts`, `packages/plugin/tests/remote-typert-gateway.test.ts`

### #1120: feat(app-core): 增强会话列表 5 态语义化状态指示（手机与平板通用）
- Author: `@canghai666x` | Branch: `feat/session-row-status-indicator`
- Touched files: `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx`, `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx`, `packages/app-core/src/screens/host-sessions-drawer/styles.ts`, `packages/app-core/src/screens/host-sessions-drawer/types.ts`

### #1119: feat(plugin): clarify sidebar plugin scope in remote mode (#1005)
- Author: `@karlmoriaty` | Branch: `feat/remote-sidebar-scope-hint`
- Touched files: `README.md`, `docs/README.ja.md`, `docs/README.pt-BR.md`, `docs/README.zh.md`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/header.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/workspaces.ts`

### #1118: feat(plugin): make Web composer Enter behavior configurable (#783)
- Author: `@karlmoriaty` | Branch: `feat/web-composer-keys`
- Touched files: `README.md`, `docs/README.zh.md`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/composer-keys.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/tests/composer-keys.test.ts`, `packages/plugin/tests/settings-local-composer-keys.test.ts`

### #1117: fix(plugin): probe multiple STUN servers for werift (#1116)
- Author: `@karlmoriaty` | Branch: `feat/werift-stun-fallback`
- Touched files: `packages/plugin/src/werift-rtc.ts`, `packages/plugin/tests/werift-rtc.test.ts`

### #1114: fix(plugin): stabilize the Remote sidebar entry and preserve connections when returning to local workspaces
- Author: `@zzalancelot` | Branch: `codex/sidebar-back-keep-connection`
- Touched files: `docs/design/plugin/functional-design.md`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/footer-lane.ts`, `packages/plugin/src/client/header.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/status-stream.ts`, `packages/plugin/tests/client-connection-pool.test.ts`, `packages/plugin/tests/footer-lane.test.ts`, `packages/plugin/tests/status-stream.test.ts`, `packages/plugin/tests/workspace-selection-resume.test.ts`

### #1113: fix(plugin): keep Remote and Exit visible during Desktop sidebar updates
- Author: `@zzalancelot` | Branch: `codex/fix-sidebar-scroll-entry`
- Touched files: `packages/plugin/src/client/footer-lane.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/tests/footer-lane.test.ts`

### #1107: feat(plugin): aggregate remote sessions and optional non-DSH workspaces
- Author: `@Railhz` | Branch: `feat/session-aggregation`
- Touched files: `README.md`, `apps/android/app.json`, `apps/android/package.json`, `apps/harmony/AppScope/app.json5`, `apps/harmony/entry/src/main/ets/net/ServerApi.ets`, `apps/ios/app.json`, `apps/ios/ios/DSHRemote.xcodeproj/project.pbxproj`, `apps/ios/ios/DSHRemote/Info.plist`, `apps/ios/package.json`, `cordis.patch.yml`, `docs/CHANGELOG.md`, `docs/session-aggregation.md`, `docs/session-aggregation.zh.md`, `dsh-plugin.json`, `package.json`, _(+24 more)_

### #1009: feat(server): add configurable TURN/Relay upload limit
- Author: `@Yubiao-Li` | Branch: `feat/server-configurable-relay-upload-limit`
- Touched files: `apps/server/.env.example`, `apps/server/README.md`, `apps/server/README.zh.md`, `apps/server/compose.yaml`, `apps/server/src/config.ts`, `apps/server/src/gateway.ts`, `apps/server/src/main.ts`, `apps/server/src/server.ts`, `apps/server/tests/server.test.ts`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/app-core/src/screens/chat-files.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/use-chat-attachments.ts`, `packages/app-core/src/screens/workspace-file-viewer.tsx`, _(+29 more)_

## Hot-Zone Source Files (119)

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
- `packages/app-core/package.json` (#1107)
- `packages/app-core/src/screens/chat-files.ts` (#1009)
- `packages/app-core/src/screens/chat-process.ts` (#1137)
- `packages/app-core/src/screens/chat-screen.tsx` (#1137, #1009)
- `packages/app-core/src/screens/chat/chat-search.ts` (#1137)
- `packages/app-core/src/screens/chat/transcript-chunks.ts` (#1137)
- `packages/app-core/src/screens/chat/use-chat-attachments.ts` (#1009)
- `packages/app-core/src/screens/chat/use-chat-transcript.ts` (#1137)
- `packages/app-core/src/screens/chat/use-session-ui-artifacts.ts` (#1137)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#1120)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#1009)
- `packages/app-core/src/screens/workspace-files-panel.tsx` (#1009)
- `packages/app-core/src/services/codex.ts` (#1126)
- `packages/app-core/src/services/connection.ts` (#1009)
- `packages/app-core/src/services/inbound-share-apply.ts` (#1009)
- `packages/app-core/src/services/workspace-file-preview.ts` (#1137)
- `packages/app-core/src/state/event-reducer.ts` (#1137)
- `packages/app-core/src/state/message-helpers.ts` (#1137)
- `packages/app-core/src/state/session-event-actions.ts` (#1134)
- `packages/app-core/src/state/ui-artifacts.ts` (#1137)
- `packages/client-core/src/codex-client.ts` (#1126)
- `packages/client-core/src/remote-gateway.ts` (#1009)
- `packages/client-core/src/workspace-download.ts` (#1009)
- `packages/p2p/package.json` (#1107)
- `packages/plugin/cordis.patch.yml` (#1107)
- `packages/plugin/dsh-plugin.json` (#1107)
- `packages/plugin/package.json` (#1107)
- `packages/plugin/src/acp/image-content.ts` (#1142)
- `packages/plugin/src/acp/virtual-harness.ts` (#1142)
- `packages/plugin/src/acp/virtual-workspace-sessions.ts` (#1142)
- `packages/plugin/src/agent-manager/events.ts` (#1142)
- `packages/plugin/src/agent-manager/install.ts` (#1142)
- `packages/plugin/src/agent-manager/math.ts` (#1142)
- `packages/plugin/src/agent-manager/mermaid.ts` (#1142)
- `packages/plugin/src/agent-manager/model.ts` (#1142)
- `packages/plugin/src/agent-manager/service.ts` (#1142)
- `packages/plugin/src/agent-manager/stream.ts` (#1142)
- `packages/plugin/src/agent-manager/syntax.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/command-palette.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/composer.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/header.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/icons.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/interactions.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/modals.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/popover.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/queue-dock.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/shared.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/sidebar.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/styles.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/tab-bar.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/timeline.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/workspace-drawer.ts` (#1142)
- `packages/plugin/src/agent-manager/ui/workspace-home.ts` (#1142)
- `packages/plugin/src/agent-manager/view.ts` (#1142)
- `packages/plugin/src/agent-manager/watch.ts` (#1142)
- `packages/plugin/src/client-capabilities.ts` (#1142, #1009)
- `packages/plugin/src/client-control.ts` (#1114, #1107)
- `packages/plugin/src/client-locale.ts` (#1142, #1119, #1118, #1114, #1107)
- `packages/plugin/src/client-runtime-contract.ts` (#1142, #1009)
- `packages/plugin/src/client-runtime.ts` (#1142, #1114, #1107, #1009)
- `packages/plugin/src/client.ts` (#1142, #1118, #1114, #1107)
- `packages/plugin/src/client/composer-keys.ts` (#1118)
- `packages/plugin/src/client/federated-session-section.ts` (#1107)
- `packages/plugin/src/client/footer-lane.ts` (#1114, #1113)
- `packages/plugin/src/client/header.ts` (#1119, #1114)
- `packages/plugin/src/client/navigation.ts` (#1142)
- `packages/plugin/src/client/settings.ts` (#1118)
- `packages/plugin/src/client/shell.ts` (#1119, #1118, #1114, #1113, #1107)
- `packages/plugin/src/client/types.ts` (#1142, #1114, #1107)
- `packages/plugin/src/client/workspaces.ts` (#1142, #1119, #1114, #1113, #1107)
- `packages/plugin/src/codex/rpc-handlers.ts` (#1126)
- `packages/plugin/src/codex/thread-pages.ts` (#1126)
- `packages/plugin/src/config.ts` (#1107)
- `packages/plugin/src/connection-controller.ts` (#1009)
- `packages/plugin/src/control-route.ts` (#1142)
- `packages/plugin/src/control-runtime.ts` (#1142, #1107)
- `packages/plugin/src/federated-sessions.ts` (#1107)
- `packages/plugin/src/harness-remote-bridge.ts` (#1009)
- `packages/plugin/src/hive/dsh.ts` (#1135)
- `packages/plugin/src/native-rtc-helper.ts` (#1139)
- `packages/plugin/src/remote-file-upload.ts` (#1142, #1009)
- `packages/plugin/src/remote-session-tools.ts` (#1142)
- `packages/plugin/src/remote-upload-client.ts` (#1009)
- `packages/plugin/src/server-connection.ts` (#1009)
- `packages/plugin/src/service.ts` (#1009)
- `packages/plugin/src/session-history-cache.ts` (#1122, #1121)
- `packages/plugin/src/status-stream.ts` (#1114)
- `packages/plugin/src/typert-gateway-switch.ts` (#1107)
- `packages/plugin/src/types.ts` (#1009)
- `packages/plugin/src/version.ts` (#1107)
- `packages/plugin/src/werift-rtc.ts` (#1117)
- `packages/plugin/src/workspace-transfer-limits.ts` (#1009)
- `packages/plugin/src/workspace-upload.ts` (#1009)
- `packages/protocol/fixtures/protocol/v1/control/connect.json` (#1009)
- `packages/protocol/package.json` (#1009)
- `packages/protocol/src/format.ts` (#1009)
- `packages/protocol/src/index.ts` (#1009)
- `packages/tui/package.json` (#1107)

## Recent Open Upstream Issues (Top 30)

- #1141: [Bug]: Windows 桌面端任务通知清理疑似触发 TypeError: notice.close is not a function [area: host, area: plugins, area: ui, bug, compatibility]
- #1138: [Feature/UX] Computer Use 本地审批被拦下时，请向远程客户端同步只读的「等待主机确认」状态 [area: host, area: ui, compatibility, enhancement, security]
- #1133: [Feature]: 保存多个 Server 配置，并支持在自建 Server 与托管 Server 之间快速切换 [area: connection, area: ui, enhancement, platform: android, platform: ios]
- #1132: [Bug] 远程 ACP 工作区（网页端与第三方客户端）新建会话后永久「运行中」，首条消息无法发出；启动帧先于事件流打开的竞态 [area: host, area: plugins, area: ui, bug, compatibility, platform: web]
- #1131: [Bug]: 0.6.12 仍在 Android/Relay 下因并发 session/list 背压反复断线（#766 回归） [area: connection, area: host, bug, compatibility, performance, platform: android, status: upstream]
- #1130: [Feature]: 允许本机显式信任已登记的工作区根目录，解决 home 工作区与外部 Agent 路径守卫冲突 [area: host, area: plugins, compatibility, enhancement, security]
- #1129: [Bug]: 直连外部 Agent 新对话打开即被判为已停止：同一认证连接上的后续 AgentChannel 被误当作 hiveOnly 访客 [area: host, area: plugins, bug, compatibility]
- #1128: [Feature]: 同一账号下支持服务端强制的设备单向控制权限（全控 / 仅被控）与多控制端授权 [area: host, area: server, area: ui, enhancement, security]
- #1127: [Bug]: Hive 房间由 dsh-Go 桌面端创建时，能添加远端 DSH，但远端收不到用户消息 [area: host, area: plugins, bug, compatibility]
- #1125: [Codex] thread/list default view hides writer-locked threads and exec/CLI-lineage sessions from remote clients (pass useStateDbOnly: true + full sourceKinds) [area: host, area: plugins, bug, compatibility]
- #1123: [Feature]: 公司受限网络下 relay 分配 100% 命中不可达节点（*.r2049.cn 被防火墙拦截），希望支持多中继候选或中继偏好 [area: connection, area: host, area: server, compatibility, enhancement]
- #1116: [Bug] Host 侧两处连接问题：多条 STUN 只取第一条导致 P2P 全回落 Relay；同 Wi-Fi 全局 IPv6 on-link 直连被标为 P2P [area: connection, area: host, bug, compatibility]
- #1108: [Bug]: "system/message" carries non-JSON-serializable data on DSH 0.3.0-rc.4 [area: host, bug, compatibility]
- #1105: [Bug]: macOS 桌面版默认 Node 24 无法加载 @roamhq/wrtc，静默回退 werift 后 Tailscale 直连超时回落 Relay [area: connection, area: host, bug, compatibility]
- #1100: [Bug] Self-hosted Server: Host remains MEMBERSHIP_REQUIRED after device removal and re-login [area: connection, area: server, bug]
- #1084: [Bug]: Desktop Remote mode still freezes after #1079: endpoint is not allowed and UI unresponsive over TURN, P2P and pure Relay
- #1066: [Bug]: dsh.r2049.cn 控制连接频繁超时 / 每 40–60 秒重连，手机端主机显示离线 [area: connection, area: host, area: server, bug, status: upstream]
- #1065: [Bug]: Android/Termux：硬链接被 SELinux（非文件系统）拒绝，DSH_REMOTE_STORAGE_HOME 无处可换，Remote 无法初始化 [area: connection, area: host, bug, compatibility]
- #1054: [Feature]: 评估升级 Expo SDK 58 / React Native 0.88，改善长会话滚动稳定性 [area: ui, compatibility, enhancement, performance, platform: android, platform: ios]
- #1047: [Bug]: [iOS 0.6.11] 空闲会话中聊天列表约 12Hz 在两个滚动位置间反复回跳（相距 836px，期间零请求） [area: ui, bug, platform: ios, status: needs-reproduction]
- #1044: [Bug]: 已发布的 ds-harness-remote-tui 0.6.11 在非 0.2.3-alpha.4 宿主上被 DSH 启动器版本检查禁用：13 行 disabled、Host 永远 pending [area: host, area: plugins, bug, compatibility]
- #1037: [Bug]: Remote Web 连接 Codex 时，TURN 下工作区大图持续转圈并加载失败，切换 Relay 后正常 [area: connection, area: host, bug, platform: ios, platform: web, status: needs-info]
- #1023: [Feature]: Self-hosted Server: reauthorize a headless Host without allowing new enrollment [area: host, area: server, enhancement, question, security]
- #1008: [Feature]: 移动端显示 DeepSeek 官方账户余额 [area: host, area: ui, enhancement, platform: android, platform: ios]
- #829: [Bug]: Windows 上 Store（MSIX）安装的 Codex 探测不到，Codex 域一直 CODEX_BINARY_UNAVAILABLE [area: host, area: plugins, bug, compatibility]
- #827: [Bug]: [Android][0.6.9] 拍照返回后提示重新连接，刚拍的照片从输入框丢失（主机侧观测到 7 次 CONNECTION_REPLACED） [area: connection, area: ui, bug, compatibility, platform: android]
- #739: [Bug]: 事件序列模型失效 [area: connection, area: host, area: ui, bug, compatibility, platform: android]
- #736: [Bug][Android] 回复中的段落/列表项无法跨块选择，只能一段一段复制（RN 选区绑定单个 Text；电脑端正常） [area: ui, bug, enhancement, platform: android, platform: ios]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
