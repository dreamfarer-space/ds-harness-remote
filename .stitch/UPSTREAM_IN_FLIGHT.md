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
| `packages/app-core/src/screens` | #1120, #1009, #957 |
| `packages/app-core/src/services` | #1009 |
| `packages/app-core/src/ui` | #957 |
| `packages/client-core/src` | #1009 |
| `packages/p2p` | #1107 |
| `packages/p2p/src` | #1115 |
| `packages/plugin` | #1107, #990 |
| `packages/plugin/src` | #1122, #1121, #1119, #1118, #1117, #1114, #1112, #1107, #1009, #990 |
| `packages/plugin/src/acp` | #1112 |
| `packages/plugin/src/agent-manager` | #1112 |
| `packages/plugin/src/client` | #1119, #1118, #1114, #1113, #1112, #1107, #990 |
| `packages/protocol` | #1009 |
| `packages/protocol/src` | #1009 |
| `packages/tui` | #1107 |

## Active Upstream Open PRs (14)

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

### #1115: perf(p2p): add WebRTC DataChannel send backpressure, cancellation, and timeouts
- Author: `@luojiyin1987` | Draft: yes | Branch: `perf/rtc-datachannel-send-backpressure`
- Touched files: `packages/p2p/src/connect-p2p.ts`, `packages/p2p/src/rtc-adapter.ts`, `packages/p2p/src/rtc-data-channel.ts`, `packages/p2p/tests/rtc-data-channel.test.ts`

### #1114: fix(plugin): stabilize the Remote sidebar entry and preserve connections when returning to local workspaces
- Author: `@zzalancelot` | Branch: `codex/sidebar-back-keep-connection`
- Touched files: `docs/design/plugin/functional-design.md`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/footer-lane.ts`, `packages/plugin/src/client/header.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/status-stream.ts`, `packages/plugin/tests/client-connection-pool.test.ts`, `packages/plugin/tests/footer-lane.test.ts`, `packages/plugin/tests/status-stream.test.ts`, `packages/plugin/tests/workspace-selection-resume.test.ts`

### #1113: fix(plugin): keep Remote and Exit visible during Desktop sidebar updates
- Author: `@zzalancelot` | Branch: `codex/fix-sidebar-scroll-entry`
- Touched files: `packages/plugin/src/client/footer-lane.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/tests/footer-lane.test.ts`

### #1112: feat(plugin): 新增桌面端「远端 Agent」管理工作台（第一期）
- Author: `@gcnyin` | Branch: `feat/agent-manager-phase1`
- Touched files: `docs/remote-tools.md`, `packages/plugin/src/acp/image-content.ts`, `packages/plugin/src/acp/virtual-harness.ts`, `packages/plugin/src/acp/virtual-workspace-sessions.ts`, `packages/plugin/src/agent-manager/events.ts`, `packages/plugin/src/agent-manager/install.ts`, `packages/plugin/src/agent-manager/math.ts`, `packages/plugin/src/agent-manager/mermaid.ts`, `packages/plugin/src/agent-manager/model.ts`, `packages/plugin/src/agent-manager/service.ts`, `packages/plugin/src/agent-manager/stream.ts`, `packages/plugin/src/agent-manager/syntax.ts`, `packages/plugin/src/agent-manager/ui/command-palette.ts`, `packages/plugin/src/agent-manager/ui/composer.ts`, `packages/plugin/src/agent-manager/ui/header.ts`, _(+31 more)_

### #1107: feat(plugin): aggregate remote sessions and optional non-DSH workspaces
- Author: `@Railhz` | Branch: `feat/session-aggregation`
- Touched files: `README.md`, `apps/android/app.json`, `apps/android/package.json`, `apps/harmony/AppScope/app.json5`, `apps/harmony/entry/src/main/ets/net/ServerApi.ets`, `apps/ios/app.json`, `apps/ios/ios/DSHRemote.xcodeproj/project.pbxproj`, `apps/ios/ios/DSHRemote/Info.plist`, `apps/ios/package.json`, `cordis.patch.yml`, `docs/CHANGELOG.md`, `docs/session-aggregation.md`, `docs/session-aggregation.zh.md`, `dsh-plugin.json`, `package.json`, _(+24 more)_

### #1009: feat(server): add configurable TURN/Relay upload limit
- Author: `@Yubiao-Li` | Branch: `feat/server-configurable-relay-upload-limit`
- Touched files: `apps/server/.env.example`, `apps/server/README.md`, `apps/server/README.zh.md`, `apps/server/compose.yaml`, `apps/server/src/config.ts`, `apps/server/src/gateway.ts`, `apps/server/src/main.ts`, `apps/server/src/server.ts`, `apps/server/tests/server.test.ts`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/app-core/src/screens/chat-files.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/use-chat-attachments.ts`, `packages/app-core/src/screens/workspace-file-viewer.tsx`, _(+27 more)_

### #990: fix(plugin): 对齐远程工作台登录、配对与主机目录选择界面
- Author: `@hairyfbot` | Branch: `dsh/rework-remote-workbench-ui`
- Touched files: `packages/plugin/package.json`, `packages/plugin/scripts/build-bundles.mjs`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/account-verification.ts`, `packages/plugin/src/client/login.ts`, `packages/plugin/src/client/pairing.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/tests/settings-inline-signin.test.ts`

### #957: style(app-core): unify hairline borders, continuous corners, and inline elevation
- Author: `@dreamfarer-space` | Branch: `upstream/unify-borders-corners-elevation`
- Touched files: `packages/app-core/src/screens/chat-appearance-screen.tsx`, `packages/app-core/src/screens/chat/styles.ts`, `packages/app-core/src/ui/code-block.tsx`, `packages/app-core/src/ui/components.tsx`, `packages/app-core/src/ui/file-card.tsx`, `packages/app-core/src/ui/platform-style.ts`, `packages/app-core/src/ui/quote-preview.tsx`, `packages/app-core/src/ui/review-card.tsx`

## Hot-Zone Source Files (117)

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
- `packages/app-core/src/screens/chat-appearance-screen.tsx` (#957)
- `packages/app-core/src/screens/chat-files.ts` (#1009)
- `packages/app-core/src/screens/chat-screen.tsx` (#1009)
- `packages/app-core/src/screens/chat/styles.ts` (#957)
- `packages/app-core/src/screens/chat/use-chat-attachments.ts` (#1009)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#1120)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#1009)
- `packages/app-core/src/screens/workspace-files-panel.tsx` (#1009)
- `packages/app-core/src/services/connection.ts` (#1009)
- `packages/app-core/src/services/inbound-share-apply.ts` (#1009)
- `packages/app-core/src/ui/code-block.tsx` (#957)
- `packages/app-core/src/ui/components.tsx` (#957)
- `packages/app-core/src/ui/file-card.tsx` (#957)
- `packages/app-core/src/ui/platform-style.ts` (#957)
- `packages/app-core/src/ui/quote-preview.tsx` (#957)
- `packages/app-core/src/ui/review-card.tsx` (#957)
- `packages/client-core/src/remote-gateway.ts` (#1009)
- `packages/client-core/src/workspace-download.ts` (#1009)
- `packages/p2p/package.json` (#1107)
- `packages/p2p/src/connect-p2p.ts` (#1115)
- `packages/p2p/src/rtc-adapter.ts` (#1115)
- `packages/p2p/src/rtc-data-channel.ts` (#1115)
- `packages/plugin/cordis.patch.yml` (#1107)
- `packages/plugin/dsh-plugin.json` (#1107)
- `packages/plugin/package.json` (#1107, #990)
- `packages/plugin/scripts/build-bundles.mjs` (#990)
- `packages/plugin/src/acp/image-content.ts` (#1112)
- `packages/plugin/src/acp/virtual-harness.ts` (#1112)
- `packages/plugin/src/acp/virtual-workspace-sessions.ts` (#1112)
- `packages/plugin/src/agent-manager/events.ts` (#1112)
- `packages/plugin/src/agent-manager/install.ts` (#1112)
- `packages/plugin/src/agent-manager/math.ts` (#1112)
- `packages/plugin/src/agent-manager/mermaid.ts` (#1112)
- `packages/plugin/src/agent-manager/model.ts` (#1112)
- `packages/plugin/src/agent-manager/service.ts` (#1112)
- `packages/plugin/src/agent-manager/stream.ts` (#1112)
- `packages/plugin/src/agent-manager/syntax.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/command-palette.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/composer.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/header.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/icons.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/interactions.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/modals.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/popover.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/queue-dock.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/shared.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/sidebar.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/styles.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/tab-bar.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/timeline.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/workspace-drawer.ts` (#1112)
- `packages/plugin/src/agent-manager/ui/workspace-home.ts` (#1112)
- `packages/plugin/src/agent-manager/view.ts` (#1112)
- `packages/plugin/src/agent-manager/watch.ts` (#1112)
- `packages/plugin/src/client-capabilities.ts` (#1112, #1009)
- `packages/plugin/src/client-control.ts` (#1114, #1107)
- `packages/plugin/src/client-locale.ts` (#1119, #1118, #1114, #1112, #1107, #990)
- `packages/plugin/src/client-runtime-contract.ts` (#1112, #1009)
- `packages/plugin/src/client-runtime.ts` (#1114, #1112, #1107, #1009)
- `packages/plugin/src/client.ts` (#1118, #1114, #1112, #1107)
- `packages/plugin/src/client/account-verification.ts` (#990)
- `packages/plugin/src/client/composer-keys.ts` (#1118)
- `packages/plugin/src/client/federated-session-section.ts` (#1107)
- `packages/plugin/src/client/footer-lane.ts` (#1114, #1113)
- `packages/plugin/src/client/header.ts` (#1119, #1114)
- `packages/plugin/src/client/login.ts` (#990)
- `packages/plugin/src/client/navigation.ts` (#1112)
- `packages/plugin/src/client/pairing.ts` (#990)
- `packages/plugin/src/client/settings.ts` (#1118, #990)
- `packages/plugin/src/client/shell.ts` (#1119, #1118, #1114, #1113, #1107, #990)
- `packages/plugin/src/client/types.ts` (#1114, #1112, #1107)
- `packages/plugin/src/client/workspaces.ts` (#1119, #1114, #1113, #1112, #1107, #990)
- `packages/plugin/src/config.ts` (#1107)
- `packages/plugin/src/connection-controller.ts` (#1009)
- `packages/plugin/src/control-route.ts` (#1112)
- `packages/plugin/src/control-runtime.ts` (#1112, #1107)
- `packages/plugin/src/federated-sessions.ts` (#1107)
- `packages/plugin/src/harness-remote-bridge.ts` (#1009)
- `packages/plugin/src/remote-file-upload.ts` (#1112, #1009)
- `packages/plugin/src/remote-session-tools.ts` (#1112)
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
- `packages/protocol/package.json` (#1009)
- `packages/protocol/src/format.ts` (#1009)
- `packages/protocol/src/index.ts` (#1009)
- `packages/tui/package.json` (#1107)

## Recent Open Upstream Issues (Top 30)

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
- #1026: [Bug]: 跨设备模型共享流缓冲上限（512 chunk）过低，thinking 模型突发输出时触发 MODEL_SHARE_BUFFER_LIMIT [area: connection, area: host, area: plugins, bug, performance]
- #1024: [Bug]: /ds-harness-remote/settings.get 与 /status 各重复请求 2 次，4 次累计 17.1s [area: host, area: plugins, area: ui, bug, performance]
- #1023: [Feature]: Self-hosted Server: reauthorize a headless Host without allowing new enrollment [area: host, area: server, enhancement, question, security]
- #1008: [Feature]: 移动端显示 DeepSeek 官方账户余额 [area: host, area: ui, enhancement, platform: android, platform: ios]
- #1007: [Bug]: [Desktop 0.3.0-rc.1] 侧栏没有 Remote：dist/client.js 仍是旧式裸 IIFE，未使用 window.__ModuleLoader__.load [area: host, area: plugins, area: ui, bug, compatibility, status: needs-info]
- #1005: [Bug]: 桌面端切到远端后，会话已切换，侧边栏仍显示本机「本地内核」且缺少远端「最近活动」 [area: host, area: plugins, area: ui, compatibility, enhancement, question]
- #996: [性能]: Host 与 React Native 客户端高频热路径排查（按触发频率排序） [area: connection, area: host, area: plugins, area: ui, enhancement, performance, platform: android, platform: ios]
- #980: [Bug]: 远程工作台 UI 全面排查与修复：统一各页面的视觉层级、布局与交互反馈 [area: host, area: plugins, area: ui, bug]
- #960: [Bug]: 0.6.11 在 DSH 0.3.0-rc.1 上桌面侧边栏无入口——客户端注册的 sidebar.footer 槽位不存在 [area: host, area: plugins, area: ui, bug, compatibility, status: needs-info]
- #873: [Bug]: ACP 与 AGY (Antigravity) 在移动端 App 使用体验现状问题梳理 [area: host, area: plugins, area: ui, bug, platform: android, platform: ios]
- #829: [Bug]: Windows 上 Store（MSIX）安装的 Codex 探测不到，Codex 域一直 CODEX_BINARY_UNAVAILABLE [area: host, area: plugins, bug, compatibility]
- #827: [Bug]: [Android][0.6.9] 拍照返回后提示重新连接，刚拍的照片从输入框丢失（主机侧观测到 7 次 CONNECTION_REPLACED） [area: connection, area: ui, bug, compatibility, platform: android]
- #826: [Bug][v0.6.9] Host↔Server 控制连接心跳精确 3×25s 超时（silentMs 75014~75019），credential_refresh 重试把恢复拖到 196 秒 [area: connection, area: host, bug, performance]
- #769: [Feature]: 远程通信与 Relay 传输系统性优化建议（会话分页增量、优先级队列、二进制压缩协议与多网卡直连治理） [area: connection, area: host, area: server, compatibility, enhancement, performance, platform: android, platform: ios, platform: web]
- #746: Hosted installer fails with user-managed Node and mixed pnpm stores [area: host, area: server, bug, compatibility, documentation]
- #739: [Bug]: 事件序列模型失效 [area: connection, area: host, area: ui, bug, compatibility, platform: android]
- #736: [Bug][Android] 回复中的段落/列表项无法跨块选择，只能一段一段复制（RN 选区绑定单个 Text；电脑端正常） [area: ui, bug, enhancement, platform: android, platform: ios]
- #698: [Bug][Android] 切后台/息屏即断：WebRTC 数据通道被系统冻结，主机侧确认为对端主动关闭（821 次全为 WebRTC data channel closed.） [area: connection, bug, platform: android, status: needs-info]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
