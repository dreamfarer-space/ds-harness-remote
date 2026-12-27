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
| `packages/app-core` | #1174 |
| `packages/app-core/src` | #1174 |
| `packages/app-core/src/app` | #1174 |
| `packages/app-core/src/lib` | #1174 |
| `packages/app-core/src/locales` | #1196, #1174 |
| `packages/app-core/src/screens` | #1243, #1242, #1196, #1174 |
| `packages/app-core/src/services` | #1174, #1171 |
| `packages/app-core/src/state` | #1174, #1171 |
| `packages/client-core/src` | #1236 |
| `packages/plugin/src` | #1237, #1236, #1235, #1221, #1152, #1151, #1114 |
| `packages/plugin/src/acp` | #1236, #1208 |
| `packages/plugin/src/client` | #1237, #1235, #1221, #1114 |
| `packages/plugin/src/codex` | #1236, #1235, #1151 |
| `packages/plugin/src/hive` | #1151 |
| `packages/plugin/src/rpc-router` | #1235 |
| `packages/protocol` | #1235 |
| `packages/protocol/src` | #1235 |
| `packages/webrtc/src` | #1152 |

## Active Upstream Open PRs (13)

### #1243: fix(app-core): 修复右滑手势被拒绝后会话抽屉无法点击的问题
- Author: `@canghai666x` | Branch: `fix/ios-drawer-reject`
- Touched files: `packages/app-core/src/screens/chat-screen.tsx`

### #1242: fix(app-core): 对齐 iPhone 和 iPad 聊天输入框的占位文字
- Author: `@canghai666x` | Branch: `fix/ios-composer-placeholder`
- Touched files: `packages/app-core/src/screens/chat/styles.ts`

### #1237: fix(remote): handle hosts page navigation and clarify local host status
- Author: `@0047ol` | Branch: `fix/workbench-hosts-1231`
- Touched files: `apps/server/src/hosts-navigation.ts`, `apps/server/src/server.ts`, `apps/server/tests/hosts-navigation.test.ts`, `apps/server/web/src/main.tsx`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/workspaces.ts`

### #1236: fix(plugin): 修复 Codex 与 ACP 工作区和会话拖动排序
- Author: `@liguobao` | Branch: `fix/desktop-workspace-session-order`
- Touched files: `docs/acp-remote.md`, `docs/codex-remote.md`, `packages/client-core/src/acp-client.ts`, `packages/client-core/tests/acp-client.test.ts`, `packages/plugin/src/acp/gateway.ts`, `packages/plugin/src/acp/virtual-harness.ts`, `packages/plugin/src/acp/virtual-prompt-commands.ts`, `packages/plugin/src/acp/virtual-rpc-router.ts`, `packages/plugin/src/acp/virtual-workspace-sessions.ts`, `packages/plugin/src/acp/workspace-store.ts`, `packages/plugin/src/client-capabilities.ts`, `packages/plugin/src/client-runtime-contract.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/codex/virtual-catalog.ts`, `packages/plugin/src/codex/virtual-harness.ts`, _(+7 more)_

### #1235: feat(plugin): 扩展桌面 Codex 指令菜单并同步本地界面语言
- Author: `@liguobao` | Branch: `feat/desktop-codex-commands`
- Touched files: `docs/codex-remote.md`, `docs/protocol.md`, `packages/plugin/src/client-capabilities.ts`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-runtime-contract.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/codex-command-locale.ts`, `packages/plugin/src/codex/command-locale.ts`, `packages/plugin/src/codex/method-policy.ts`, `packages/plugin/src/codex/rpc-handlers.ts`, `packages/plugin/src/codex/virtual-commands.ts`, `packages/plugin/src/codex/virtual-contract.ts`, `packages/plugin/src/codex/virtual-harness.ts`, `packages/plugin/src/codex/virtual-live.ts`, _(+10 more)_

### #1221: feat(plugin): aggregate remote sessions with review fixes
- Author: `@Railhz` | Branch: `feat/session-aggregation`
- Touched files: `README.md`, `docs/CHANGELOG.md`, `docs/session-aggregation.md`, `docs/session-aggregation.zh.md`, `packages/plugin/README.md`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/federated-session-section.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/config.ts`, `packages/plugin/src/control-runtime.ts`, _(+7 more)_

### #1208: fix(plugin): discover Cursor desktop workspaces
- Author: `@zzalancelot` | Branch: `codex/fix-cursor-workspace-discovery`
- Touched files: `docs/acp-remote.md`, `packages/plugin/src/acp/adapters/cursor-process.ts`, `packages/plugin/src/acp/adapters/isolated-process.ts`, `packages/plugin/src/acp/cursor-workspaces.ts`, `packages/plugin/src/acp/gateway.ts`, `packages/plugin/tests/acp-gateway.test.ts`, `packages/plugin/tests/cursor-workspaces.test.ts`

### #1196: feat(app-core): 重构会话导航页布局与底部新建/搜索悬浮栏
- Author: `@dreamfarer-space` | Branch: `feat/redesign-session-nav-drawer`
- Touched files: `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/composer.tsx`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/src/screens/chat/new-session-chrome.tsx`, _(+16 more)_

### #1174: feat(app-core): 支持多Server配置和切换
- Author: `@canghai666x` | Branch: `feat/multi-server-profiles`
- Touched files: `packages/app-core/App.tsx`, `packages/app-core/src/app/root-overlays.tsx`, `packages/app-core/src/app/route-screen-renderer.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/lib/server-url.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, _(+23 more)_

### #1171: fix(app-core): 清理已移除主机的工作区收藏及最近连接状态
- Author: `@kasnars` | Branch: `fix/mobile-remembered-host-cleanup`
- Touched files: `packages/app-core/src/services/device-directory.ts`, `packages/app-core/src/services/storage.ts`, `packages/app-core/src/state/account-actions.ts`, `packages/app-core/src/state/account-effects.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store.ts`, `packages/app-core/src/state/workspace-actions.ts`, `packages/app-core/tests/account-workspace-cleanup.test.ts`, `packages/app-core/tests/device-directory.test.ts`, `packages/app-core/tests/error-banner.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/app-core/tests/state-operation-isolation.test.ts`

### #1152: perf(plugin): 中继重连时优先发送会话首屏与上翻历史
- Author: `@ltmroberthk915` | Branch: `fix/go-relay-recovery`
- Touched files: `docs/protocol.md`, `packages/plugin/src/connection-controller.ts`, `packages/plugin/src/relay-session-queue.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/types.ts`, `packages/plugin/tests/relay-session-queue.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/webrtc/src/serial-send.ts`, `packages/webrtc/tests/serial-send.test.ts`

### #1151: feat(plugin): 为 DSH Go 增加可选的 Codex 单聊历史恢复与只读跟随
- Author: `@ltmroberthk915` | Branch: `fix/go-codex-recovery`
- Touched files: `docs/codex-remote.md`, `packages/plugin/src/codex/desktop-activity.ts`, `packages/plugin/src/codex/domain.ts`, `packages/plugin/src/codex/history-reader.ts`, `packages/plugin/src/codex/peer-bridge.ts`, `packages/plugin/src/codex/rpc-handlers.ts`, `packages/plugin/src/codex/visible-drafts.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/hive/codex-observers.ts`, `packages/plugin/src/hive/codex-submissions.ts`, `packages/plugin/src/hive/feed.ts`, `packages/plugin/src/hive/history.ts`, `packages/plugin/src/hive/host.ts`, `packages/plugin/src/hive/not-live.ts`, `packages/plugin/src/service.ts`, _(+14 more)_

### #1114: fix(plugin): stabilize the Remote sidebar entry and preserve connections when returning to local workspaces
- Author: `@zzalancelot` | Branch: `codex/sidebar-back-keep-connection`
- Touched files: `docs/design/plugin/functional-design.md`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/footer-lane.ts`, `packages/plugin/src/client/header.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/status-stream.ts`, `packages/plugin/tests/client-connection-pool.test.ts`, `packages/plugin/tests/footer-lane.test.ts`, `packages/plugin/tests/status-stream.test.ts`, `packages/plugin/tests/workspace-selection-resume.test.ts`

## Hot-Zone Source Files (111)

- `apps/server/src/hosts-navigation.ts` (#1237)
- `apps/server/src/server.ts` (#1237)
- `apps/server/web/src/main.tsx` (#1237)
- `packages/app-core/App.tsx` (#1174)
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
- `packages/app-core/src/screens/chat-screen.tsx` (#1243, #1196, #1174)
- `packages/app-core/src/screens/chat/composer.tsx` (#1196)
- `packages/app-core/src/screens/chat/messages.tsx` (#1196)
- `packages/app-core/src/screens/chat/new-session-chrome.tsx` (#1196)
- `packages/app-core/src/screens/chat/styles.ts` (#1242, #1196)
- `packages/app-core/src/screens/home-actions-menu.tsx` (#1196, #1174)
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
- `packages/app-core/src/screens/server-profiles-sheet.tsx` (#1174)
- `packages/app-core/src/screens/settings-screen.tsx` (#1174)
- `packages/app-core/src/screens/setup-screens.tsx` (#1174)
- `packages/app-core/src/services/browse-memory.ts` (#1174)
- `packages/app-core/src/services/device-directory.ts` (#1171)
- `packages/app-core/src/services/server-session-manager.ts` (#1174)
- `packages/app-core/src/services/storage.ts` (#1174, #1171)
- `packages/app-core/src/state/account-actions.ts` (#1174, #1171)
- `packages/app-core/src/state/account-effects.ts` (#1171)
- `packages/app-core/src/state/connection-actions.ts` (#1171)
- `packages/app-core/src/state/session-runtime.ts` (#1171)
- `packages/app-core/src/state/store-state.ts` (#1174)
- `packages/app-core/src/state/store.ts` (#1174, #1171)
- `packages/app-core/src/state/workspace-actions.ts` (#1171)
- `packages/app-core/src/types.ts` (#1174)
- `packages/client-core/src/acp-client.ts` (#1236)
- `packages/plugin/src/acp/adapters/cursor-process.ts` (#1208)
- `packages/plugin/src/acp/adapters/isolated-process.ts` (#1208)
- `packages/plugin/src/acp/cursor-workspaces.ts` (#1208)
- `packages/plugin/src/acp/gateway.ts` (#1236, #1208)
- `packages/plugin/src/acp/virtual-harness.ts` (#1236)
- `packages/plugin/src/acp/virtual-prompt-commands.ts` (#1236)
- `packages/plugin/src/acp/virtual-rpc-router.ts` (#1236)
- `packages/plugin/src/acp/virtual-workspace-sessions.ts` (#1236)
- `packages/plugin/src/acp/workspace-store.ts` (#1236)
- `packages/plugin/src/client-capabilities.ts` (#1236, #1235)
- `packages/plugin/src/client-control.ts` (#1235, #1221, #1114)
- `packages/plugin/src/client-locale.ts` (#1237, #1221, #1114)
- `packages/plugin/src/client-runtime-contract.ts` (#1236, #1235)
- `packages/plugin/src/client-runtime.ts` (#1236, #1235, #1221, #1114)
- `packages/plugin/src/client.ts` (#1235, #1221, #1114)
- `packages/plugin/src/client/codex-command-locale.ts` (#1235)
- `packages/plugin/src/client/federated-session-section.ts` (#1221)
- `packages/plugin/src/client/footer-lane.ts` (#1114)
- `packages/plugin/src/client/header.ts` (#1114)
- `packages/plugin/src/client/shell.ts` (#1221, #1114)
- `packages/plugin/src/client/types.ts` (#1221, #1114)
- `packages/plugin/src/client/workspaces.ts` (#1237, #1221, #1114)
- `packages/plugin/src/codex/command-locale.ts` (#1235)
- `packages/plugin/src/codex/desktop-activity.ts` (#1151)
- `packages/plugin/src/codex/domain.ts` (#1151)
- `packages/plugin/src/codex/history-reader.ts` (#1151)
- `packages/plugin/src/codex/method-policy.ts` (#1235)
- `packages/plugin/src/codex/peer-bridge.ts` (#1151)
- `packages/plugin/src/codex/rpc-handlers.ts` (#1235, #1151)
- `packages/plugin/src/codex/virtual-catalog.ts` (#1236)
- `packages/plugin/src/codex/virtual-commands.ts` (#1235)
- `packages/plugin/src/codex/virtual-contract.ts` (#1235)
- `packages/plugin/src/codex/virtual-harness.ts` (#1236, #1235)
- `packages/plugin/src/codex/virtual-live.ts` (#1235)
- `packages/plugin/src/codex/virtual-order.ts` (#1236)
- `packages/plugin/src/codex/visible-drafts.ts` (#1151)
- `packages/plugin/src/config.ts` (#1221)
- `packages/plugin/src/connection-controller.ts` (#1152)
- `packages/plugin/src/control-runtime.ts` (#1221)
- `packages/plugin/src/federated-sessions.ts` (#1221)
- `packages/plugin/src/harness-remote-bridge.ts` (#1151)
- `packages/plugin/src/hive/codex-observers.ts` (#1151)
- `packages/plugin/src/hive/codex-submissions.ts` (#1151)
- `packages/plugin/src/hive/feed.ts` (#1151)
- `packages/plugin/src/hive/history.ts` (#1151)
- `packages/plugin/src/hive/host.ts` (#1151)
- `packages/plugin/src/hive/not-live.ts` (#1151)
- `packages/plugin/src/relay-session-queue.ts` (#1152)
- `packages/plugin/src/rpc-router/types.ts` (#1235)
- `packages/plugin/src/server-connection.ts` (#1152)
- `packages/plugin/src/service.ts` (#1235, #1151)
- `packages/plugin/src/status-stream.ts` (#1114)
- `packages/plugin/src/typert-gateway-switch.ts` (#1221)
- `packages/plugin/src/types.ts` (#1152)
- `packages/plugin/src/virtual-order.ts` (#1236)
- `packages/protocol/fixtures/protocol/v1/negotiation/capabilities.json` (#1235)
- `packages/protocol/src/index.ts` (#1235)
- `packages/webrtc/src/serial-send.ts` (#1152)

## Recent Open Upstream Issues (Top 30)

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
- #1177: [Feature]: 进行中的目标增加暂停恢复功能 [area: ui, enhancement, platform: android, platform: ios]
- #1176: [Feature]: 希望添加类型dsh-go页面的原生插件使用 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: ios]
- #1172: [Feature]: Host 插件连接改为「启动完成后空闲再连 + 指数退避」，避免开机阶段占用启动窗口 [area: connection, area: host, enhancement, performance]
- #1170: [Bug]: 移动端换账号重新登录后，已移除主机的工作区收藏和最近连接状态仍有残留 [area: ui, bug, platform: android, platform: ios]
- #1167: [Bug]: 通过 Remote 访问时 Timeline 讨论无法发送，点「发送给智能体」提示「未能确认是否保存」 [area: host, area: plugins, bug, compatibility, platform: web]
- #1166: [Feature]: Host 单端配置自建 Relay，App 和 Web 通过现有加密连接协商切换 [area: connection, area: host, area: server, compatibility, enhancement, platform: android, platform: ios, platform: web, security]
- #1138: [Feature/UX] Computer Use 本地审批被拦下时，请向远程客户端同步只读的「等待主机确认」状态 [area: host, area: ui, compatibility, enhancement, security]
- #1133: [Feature]: 保存多个 Server 配置，并支持在自建 Server 与托管 Server 之间快速切换 [area: connection, area: ui, enhancement, platform: android, platform: ios]
- #1130: [Feature]: 允许本机显式信任已登记的工作区根目录，解决 home 工作区与外部 Agent 路径守卫冲突 [area: host, area: plugins, compatibility, enhancement, security]
- #1129: [Bug]: 直连外部 Agent 新对话打开即被判为已停止：同一认证连接上的后续 AgentChannel 被误当作 hiveOnly 访客 [area: host, area: plugins, bug, compatibility]
- #1108: [Bug]: "system/message" carries non-JSON-serializable data on DSH 0.3.0-rc.4 [area: host, bug, compatibility]
- #1100: [Bug] Self-hosted Server: Host remains MEMBERSHIP_REQUIRED after device removal and re-login [area: connection, area: server, bug]
- #1084: [Bug]: Desktop Remote mode still freezes after #1079: endpoint is not allowed and UI unresponsive over TURN, P2P and pure Relay
- #1008: [Feature]: 移动端显示 DeepSeek 官方账户余额 [area: host, area: ui, enhancement, platform: android, platform: ios]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
