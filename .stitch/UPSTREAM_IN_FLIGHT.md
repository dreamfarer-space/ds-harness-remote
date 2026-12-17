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
| `apps/ios/ios` | #1046 |
| `apps/server` | #1009 |
| `apps/server/src` | #1009 |
| `cordis.patch.yml` | #1030 |
| `package.json` | #1000 |
| `packages/app-core` | #1046 |
| `packages/app-core/src/app` | #1046 |
| `packages/app-core/src/lib` | #1046 |
| `packages/app-core/src/screens` | #1046, #1009, #957 |
| `packages/app-core/src/services` | #1009 |
| `packages/app-core/src/ui` | #1046, #957 |
| `packages/client-core/src` | #1009 |
| `packages/plugin` | #1030, #990 |
| `packages/plugin/src` | #1030, #1017, #1011, #1009, #1000, #995, #990, #776 |
| `packages/plugin/src/client` | #1017, #1011, #990 |
| `packages/plugin/src/model-share` | #1031 |
| `packages/protocol` | #1009 |
| `packages/protocol/src` | #1009 |
| `packages/tui-plugin` | #1030 |
| `patches/werift@0.26.0.patch` | #1000 |

## Active Upstream Open PRs (11)

### #1046: fix(app-core): 补齐高对比度长尾：禁用透明度、结构描边、遮罩烘焙与选区色
- Author: `@gcnyin` | Branch: `fix/app-core-high-contrast-long-tail`
- Touched files: `apps/ios/ios/DSHRemote/Images.xcassets/SplashScreenBackground.colorset/Contents.json`, `docs/design/DESIGN.md`, `packages/app-core/App.tsx`, `packages/app-core/src/app/use-app-lifecycle.ts`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx`, `packages/app-core/src/screens/attention-inbox/styles.ts`, `packages/app-core/src/screens/automation/styles.ts`, `packages/app-core/src/screens/bot-mode-screen.tsx`, `packages/app-core/src/screens/bot-sidebar-section.tsx`, `packages/app-core/src/screens/bot/aside.tsx`, `packages/app-core/src/screens/bot/browser-pane.tsx`, `packages/app-core/src/screens/bot/cards.tsx`, `packages/app-core/src/screens/bot/conversation-list.tsx`, `packages/app-core/src/screens/bot/ds-bot-settings-screen.tsx`, _(+69 more)_

### #1031: fix(plugin): unwrap same-Host model-share sources on borrower to preserve replayState
- Author: `@luojiyin1987` | Draft: yes | Branch: `fix/model-share-borrower-replay-state-1025`
- Touched files: `packages/plugin/src/model-share/adapter.ts`, `packages/plugin/tests/model-share-e2e.test.ts`, `packages/plugin/tests/model-share.test.ts`

### #1030: fix: keep agent backends disabled by default
- Author: `@luojiyin1987` | Branch: `fix/agent-backends-opt-in`
- Touched files: `README.md`, `cordis.patch.yml`, `docs/README.ja.md`, `docs/README.pt-BR.md`, `docs/README.zh.md`, `docs/acp-remote.md`, `docs/codex-remote.md`, `docs/design/PRODUCT.md`, `docs/design/plugin/functional-design.md`, `packages/plugin/cordis.patch.yml`, `packages/plugin/src/config.ts`, `packages/plugin/tests/acp-gateway.test.ts`, `packages/plugin/tests/config.test.ts`, `packages/tui-plugin/cordis.patch.yml`

### #1017: fix(plugin): keep the Desktop remote status strip clear of titlebar controls
- Author: `@zzalancelot` | Branch: `fix/desktop-remote-header-clearance`
- Touched files: `packages/plugin/src/client.ts`, `packages/plugin/src/client/header-clearance.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/tests/header-clearance.test.ts`

### #1011: feat: localize browser name
- Author: `@smmisha` | Branch: `feat/localized-browser-name-updated`
- Touched files: `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/presentation.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/tests/remote-web-browser-name.test.ts`

### #1009: feat(server): add configurable TURN/Relay upload limit
- Author: `@Yubiao-Li` | Branch: `feat/server-configurable-relay-upload-limit`
- Touched files: `apps/server/.env.example`, `apps/server/README.md`, `apps/server/README.zh.md`, `apps/server/compose.yaml`, `apps/server/src/config.ts`, `apps/server/src/gateway.ts`, `apps/server/src/main.ts`, `apps/server/src/server.ts`, `apps/server/tests/server.test.ts`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/app-core/src/screens/chat-files.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/use-chat-attachments.ts`, `packages/app-core/src/screens/workspace-file-viewer.tsx`, _(+27 more)_

### #1000: fix(plugin): iceServers 为空或仅 TURN 时不再静默回退 werift 内置 Google STUN (#965)
- Author: `@yuxuan-fan` | Branch: `fix/ice-no-silent-google-stun`
- Touched files: `docs/network.md`, `package.json`, `packages/plugin/src/client-connection.ts`, `packages/plugin/src/ice-servers.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/transport-upgrade.ts`, `packages/plugin/tests/ice-servers.test.ts`, `packages/plugin/tests/werift-rtc.test.ts`, `patches/werift@0.26.0.patch`

### #995: fix(webrtc): keep the Hyper-V external switch as a physical LAN uplink
- Author: `@gongfpp` | Branch: `fix/993-vethernet-bridge`
- Touched files: `packages/plugin/src/native-rtc-helper.ts`, `packages/plugin/src/werift-rtc.ts`, `packages/plugin/tests/werift-rtc.test.ts`

### #990: fix(plugin): 对齐远程工作台登录、配对与主机目录选择界面
- Author: `@hairyfbot` | Branch: `dsh/rework-remote-workbench-ui`
- Touched files: `packages/plugin/package.json`, `packages/plugin/scripts/build-bundles.mjs`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/login.ts`, `packages/plugin/src/client/pairing.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/workspaces.ts`

### #957: style(app-core): unify hairline borders, continuous corners, and inline elevation
- Author: `@dreamfarer-space` | Branch: `upstream/unify-borders-corners-elevation`
- Touched files: `packages/app-core/src/screens/chat-appearance-screen.tsx`, `packages/app-core/src/screens/chat/styles.ts`, `packages/app-core/src/ui/code-block.tsx`, `packages/app-core/src/ui/components.tsx`, `packages/app-core/src/ui/file-card.tsx`, `packages/app-core/src/ui/platform-style.ts`, `packages/app-core/src/ui/quote-preview.tsx`, `packages/app-core/src/ui/review-card.tsx`

### #776: fix(plugin): let session/list and session/message run without a workspaceId
- Author: `@sailtrack410` | Branch: `fix/issue-587`
- Touched files: `packages/plugin/src/remote-session-tools.ts`, `packages/plugin/src/remote-tools.ts`, `packages/plugin/tests/remote-session-tools.test.ts`

## Hot-Zone Source Files (136)

- `apps/ios/ios/DSHRemote/Images.xcassets/SplashScreenBackground.colorset/Contents.json` (#1046)
- `apps/server/.env.example` (#1009)
- `apps/server/compose.yaml` (#1009)
- `apps/server/src/config.ts` (#1009)
- `apps/server/src/gateway.ts` (#1009)
- `apps/server/src/main.ts` (#1009)
- `apps/server/src/server.ts` (#1009)
- `cordis.patch.yml` (#1030)
- `package.json` (#1000)
- `packages/app-core/App.tsx` (#1046)
- `packages/app-core/src/app/use-app-lifecycle.ts` (#1046)
- `packages/app-core/src/lib/navigation.ts` (#1046)
- `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx` (#1046)
- `packages/app-core/src/screens/attention-inbox/styles.ts` (#1046)
- `packages/app-core/src/screens/automation/styles.ts` (#1046)
- `packages/app-core/src/screens/bot-mode-screen.tsx` (#1046)
- `packages/app-core/src/screens/bot-sidebar-section.tsx` (#1046)
- `packages/app-core/src/screens/bot/aside.tsx` (#1046)
- `packages/app-core/src/screens/bot/browser-pane.tsx` (#1046)
- `packages/app-core/src/screens/bot/cards.tsx` (#1046)
- `packages/app-core/src/screens/bot/conversation-list.tsx` (#1046)
- `packages/app-core/src/screens/bot/ds-bot-settings-screen.tsx` (#1046)
- `packages/app-core/src/screens/bot/ds-bot-settings-styles.ts` (#1046)
- `packages/app-core/src/screens/bot/ds-bot-settings-subpages.tsx` (#1046)
- `packages/app-core/src/screens/bot/editor.tsx` (#1046)
- `packages/app-core/src/screens/bot/interactive-cards.tsx` (#1046)
- `packages/app-core/src/screens/bot/panel-styles.ts` (#1046)
- `packages/app-core/src/screens/bot/popover-menu.tsx` (#1046)
- `packages/app-core/src/screens/bot/profile-page.tsx` (#1046)
- `packages/app-core/src/screens/bot/profile-sections.tsx` (#1046)
- `packages/app-core/src/screens/bot/profile-subpages.tsx` (#1046)
- `packages/app-core/src/screens/bot/reference-chat-modal.tsx` (#1046)
- `packages/app-core/src/screens/bot/reply-view.tsx` (#1046)
- `packages/app-core/src/screens/bot/schedules-panel.tsx` (#1046)
- `packages/app-core/src/screens/bot/side-chat-panel.tsx` (#1046)
- `packages/app-core/src/screens/bot/styles.ts` (#1046)
- `packages/app-core/src/screens/bot/task-bar.tsx` (#1046)
- `packages/app-core/src/screens/bot/view-card.tsx` (#1046)
- `packages/app-core/src/screens/bot/view-chart.tsx` (#1046)
- `packages/app-core/src/screens/chat-appearance-screen.tsx` (#1046, #957)
- `packages/app-core/src/screens/chat-files.ts` (#1009)
- `packages/app-core/src/screens/chat-screen.tsx` (#1009)
- `packages/app-core/src/screens/chat-trajectory.tsx` (#1046)
- `packages/app-core/src/screens/chat/activity-card-shared.tsx` (#1046)
- `packages/app-core/src/screens/chat/agents.tsx` (#1046)
- `packages/app-core/src/screens/chat/background-jobs-card.tsx` (#1046)
- `packages/app-core/src/screens/chat/composer-quote-list.tsx` (#1046)
- `packages/app-core/src/screens/chat/confirm-dialog.tsx` (#1046)
- `packages/app-core/src/screens/chat/handoff-modal.tsx` (#1046)
- `packages/app-core/src/screens/chat/header-menu-popover.tsx` (#1046)
- `packages/app-core/src/screens/chat/messages.tsx` (#1046)
- `packages/app-core/src/screens/chat/search-bar.tsx` (#1046)
- `packages/app-core/src/screens/chat/session-activity.tsx` (#1046)
- `packages/app-core/src/screens/chat/session-info.tsx` (#1046)
- `packages/app-core/src/screens/chat/styles.ts` (#1046, #957)
- `packages/app-core/src/screens/chat/timeline-dock.tsx` (#1046)
- `packages/app-core/src/screens/chat/use-chat-attachments.ts` (#1009)
- `packages/app-core/src/screens/device-rename-modal.tsx` (#1046)
- `packages/app-core/src/screens/device-screens.tsx` (#1046)
- `packages/app-core/src/screens/diagnostics-screen.tsx` (#1046)
- `packages/app-core/src/screens/home-actions-menu.tsx` (#1046)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#1046)
- `packages/app-core/src/screens/message-actions.tsx` (#1046)
- `packages/app-core/src/screens/pdf-preview.tsx` (#1046)
- `packages/app-core/src/screens/plugins-modal.tsx` (#1046)
- `packages/app-core/src/screens/remote-hosts-screen.tsx` (#1046)
- `packages/app-core/src/screens/session-context-menu-modal.tsx` (#1046)
- `packages/app-core/src/screens/session-tools-panel.tsx` (#1046)
- `packages/app-core/src/screens/settings-screen.tsx` (#1046)
- `packages/app-core/src/screens/setup-screens.tsx` (#1046)
- `packages/app-core/src/screens/terminal-panel.tsx` (#1046)
- `packages/app-core/src/screens/workspace-changes/changes-controls-bar.tsx` (#1046)
- `packages/app-core/src/screens/workspace-changes/changes-diff-viewer.tsx` (#1046)
- `packages/app-core/src/screens/workspace-changes/changes-drawer-shell.tsx` (#1046)
- `packages/app-core/src/screens/workspace-changes/changes-drawers.tsx` (#1046)
- `packages/app-core/src/screens/workspace-changes/changes-file-list.tsx` (#1046)
- `packages/app-core/src/screens/workspace-changes/changes-floating-bars.tsx` (#1046)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#1046, #1009)
- `packages/app-core/src/screens/workspace-files-panel.tsx` (#1046, #1009)
- `packages/app-core/src/screens/workspace-modals.tsx` (#1046)
- `packages/app-core/src/services/connection.ts` (#1009)
- `packages/app-core/src/services/inbound-share-apply.ts` (#1009)
- `packages/app-core/src/ui/code-block.tsx` (#1046, #957)
- `packages/app-core/src/ui/components.tsx` (#1046, #957)
- `packages/app-core/src/ui/file-card.tsx` (#1046, #957)
- `packages/app-core/src/ui/markdown-helpers.ts` (#1046)
- `packages/app-core/src/ui/math-formula.tsx` (#1046)
- `packages/app-core/src/ui/mention-popover.tsx` (#1046)
- `packages/app-core/src/ui/mermaid/mermaid-block.tsx` (#1046)
- `packages/app-core/src/ui/platform-style.ts` (#957)
- `packages/app-core/src/ui/quote-preview.tsx` (#1046, #957)
- `packages/app-core/src/ui/review-card.tsx` (#1046, #957)
- `packages/app-core/src/ui/selectable-text.tsx` (#1046)
- `packages/app-core/src/ui/sheet.tsx` (#1046)
- `packages/app-core/src/ui/theme-context.tsx` (#1046)
- `packages/app-core/src/ui/use-system-high-contrast.ts` (#1046)
- `packages/client-core/src/remote-gateway.ts` (#1009)
- `packages/client-core/src/workspace-download.ts` (#1009)
- `packages/plugin/cordis.patch.yml` (#1030)
- `packages/plugin/package.json` (#990)
- `packages/plugin/scripts/build-bundles.mjs` (#990)
- `packages/plugin/src/client-capabilities.ts` (#1009)
- `packages/plugin/src/client-connection.ts` (#1000)
- `packages/plugin/src/client-locale.ts` (#1011, #990)
- `packages/plugin/src/client-runtime-contract.ts` (#1009)
- `packages/plugin/src/client-runtime.ts` (#1009)
- `packages/plugin/src/client.ts` (#1017)
- `packages/plugin/src/client/header-clearance.ts` (#1017)
- `packages/plugin/src/client/login.ts` (#990)
- `packages/plugin/src/client/pairing.ts` (#990)
- `packages/plugin/src/client/presentation.ts` (#1011)
- `packages/plugin/src/client/settings.ts` (#990)
- `packages/plugin/src/client/shell.ts` (#1017, #990)
- `packages/plugin/src/client/workspaces.ts` (#1011, #990)
- `packages/plugin/src/config.ts` (#1030)
- `packages/plugin/src/connection-controller.ts` (#1009)
- `packages/plugin/src/harness-remote-bridge.ts` (#1009)
- `packages/plugin/src/ice-servers.ts` (#1000)
- `packages/plugin/src/model-share/adapter.ts` (#1031)
- `packages/plugin/src/native-rtc-helper.ts` (#995)
- `packages/plugin/src/remote-file-upload.ts` (#1009)
- `packages/plugin/src/remote-session-tools.ts` (#776)
- `packages/plugin/src/remote-tools.ts` (#776)
- `packages/plugin/src/remote-upload-client.ts` (#1009)
- `packages/plugin/src/server-connection.ts` (#1009, #1000)
- `packages/plugin/src/service.ts` (#1009)
- `packages/plugin/src/transport-upgrade.ts` (#1000)
- `packages/plugin/src/types.ts` (#1009)
- `packages/plugin/src/werift-rtc.ts` (#995)
- `packages/plugin/src/workspace-transfer-limits.ts` (#1009)
- `packages/plugin/src/workspace-upload.ts` (#1009)
- `packages/protocol/package.json` (#1009)
- `packages/protocol/src/format.ts` (#1009)
- `packages/protocol/src/index.ts` (#1009)
- `packages/tui-plugin/cordis.patch.yml` (#1030)
- `patches/werift@0.26.0.patch` (#1000)

## Recent Open Upstream Issues (Top 30)

- #1044: [Bug]: 已发布的 ds-harness-remote-tui 0.6.11 在非 0.2.3-alpha.4 宿主上被 DSH 启动器版本检查禁用：13 行 disabled、Host 永远 pending [area: host, area: plugins, bug, compatibility]
- #1043: [Feature]: 支持用户自定义第三方 DSH 插件的 Remote RPC 转发白名单 [area: host, area: plugins, area: ui, compatibility, enhancement, security]
- #1037: [Bug]: Remote Web 连接 Codex 时，TURN 下工作区大图持续转圈并加载失败，切换 Relay 后正常 [area: connection, area: host, bug, platform: ios, platform: web, status: needs-info]
- #1035: [Feature]: 统一移动端 Agent 与 Bot 的运行中发送交互，单条消息可临时排队或插话且不改默认偏好 [accessibility, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1034: [Feature]: Android / iOS Bot 模式跟进 DS-Bot 0.4.13，优先补齐群目标控制、DeepView 卡片和附件分块上传 [area: host, area: plugins, area: ui, bug, compatibility, enhancement, platform: android, platform: ios]
- #1026: [Bug]: 跨设备模型共享流缓冲上限（512 chunk）过低，thinking 模型突发输出时触发 MODEL_SHARE_BUFFER_LIMIT [area: connection, area: host, area: plugins, bug, performance]
- #1024: [Bug]: /ds-harness-remote/settings.get 与 /status 各重复请求 2 次，4 次累计 17.1s [area: host, area: plugins, area: ui, bug, performance]
- #1023: [Feature]: Self-hosted Server: reauthorize a headless Host without allowing new enrollment [area: host, area: server, enhancement, question, security]
- #1018: [Bug]: 建议连接三方 agent 功能默认关闭，agy acp 存在被封禁风险 [area: host, area: plugins, bug, compatibility, enhancement]
- #1008: [Feature]: 移动端显示 DeepSeek 官方账户余额 [area: host, area: ui, enhancement, platform: android, platform: ios]
- #1007: [Bug]: [Desktop 0.3.0-rc.1] 侧栏没有 Remote：dist/client.js 仍是旧式裸 IIFE，未使用 window.__ModuleLoader__.load [area: host, area: plugins, area: ui, bug, compatibility, status: needs-info]
- #1005: [Bug]: 桌面端切到远端后，会话已切换，侧边栏仍显示本机「本地内核」且缺少远端「最近活动」 [area: host, area: plugins, area: ui, compatibility, enhancement, question]
- #998: [Feature]: Brazilian Portuguese (pt-BR) for the Android and iOS app [area: ui, enhancement, platform: android, platform: ios]
- #996: [性能]: Host 与 React Native 客户端高频热路径排查（按触发频率排序） [area: connection, area: host, area: plugins, area: ui, enhancement, performance, platform: android, platform: ios]
- #993: [Bug]: Windows vEthernet (External Switch) 被 ^veth 正则过滤导致同局域网无法直连 [area: connection, area: host, bug, compatibility]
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
