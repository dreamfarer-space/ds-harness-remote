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
| `apps/server` | #1009 |
| `apps/server/src` | #1009 |
| `package.json` | #1000 |
| `packages/app-core/src` | #1061 |
| `packages/app-core/src/screens` | #1061, #1009, #957 |
| `packages/app-core/src/services` | #1061, #1009 |
| `packages/app-core/src/state` | #1061 |
| `packages/app-core/src/ui` | #957 |
| `packages/client-core/src` | #1061, #1009 |
| `packages/plugin` | #990 |
| `packages/plugin/src` | #1061, #1060, #1017, #1011, #1009, #1000, #990 |
| `packages/plugin/src/acp` | #1061 |
| `packages/plugin/src/client` | #1060, #1017, #1011, #990 |
| `packages/plugin/src/codex` | #1060 |
| `packages/plugin/src/model-share` | #1056 |
| `packages/protocol` | #1009 |
| `packages/protocol/src` | #1061, #1009 |
| `patches/werift@0.26.0.patch` | #1000 |

## Active Upstream Open PRs (9)

### #1061: feat(acp,app-core): 适配 Antigravity CLI 1.6.0 会话恢复、按消息分叉与实时状态同步
- Author: `@gcnyin` | Branch: `feat/agy-cli-1.6-adapt`
- Touched files: `docs/acp-remote.md`, `docs/protocol.md`, `packages/app-core/src/screens/message-actions.tsx`, `packages/app-core/src/screens/session-context-menu-modal.tsx`, `packages/app-core/src/services/connection.ts`, `packages/app-core/src/services/cursor.ts`, `packages/app-core/src/services/remote-runtime.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/event-reducer.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-event-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/src/state/store.ts`, `packages/app-core/src/types.ts`, _(+18 more)_

### #1060: perf(plugin): coalesce startup control reads and backend probes (#1024)
- Author: `@karlmoriaty` | Branch: `fix/plugin-control-dedupe`
- Touched files: `packages/plugin/src/client.ts`, `packages/plugin/src/client/control-result.ts`, `packages/plugin/src/codex/binary-discovery.ts`, `packages/plugin/src/control-runtime.ts`, `packages/plugin/tests/client-control-reads.test.ts`, `packages/plugin/tests/codex-domain.test.ts`, `packages/plugin/tests/control-runtime.test.ts`

### #1056: fix(model-share): raise chunk buffer ceiling and drain in bounded batches (#1026)
- Author: `@ashishdhillon` | Branch: `fix/model-share-chunk-buffer-limit-1026`
- Touched files: `packages/plugin/src/model-share/host.ts`, `packages/plugin/tests/model-share.test.ts`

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

### #990: fix(plugin): 对齐远程工作台登录、配对与主机目录选择界面
- Author: `@hairyfbot` | Branch: `dsh/rework-remote-workbench-ui`
- Touched files: `packages/plugin/package.json`, `packages/plugin/scripts/build-bundles.mjs`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/login.ts`, `packages/plugin/src/client/pairing.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/workspaces.ts`

### #957: style(app-core): unify hairline borders, continuous corners, and inline elevation
- Author: `@dreamfarer-space` | Branch: `upstream/unify-borders-corners-elevation`
- Touched files: `packages/app-core/src/screens/chat-appearance-screen.tsx`, `packages/app-core/src/screens/chat/styles.ts`, `packages/app-core/src/ui/code-block.tsx`, `packages/app-core/src/ui/components.tsx`, `packages/app-core/src/ui/file-card.tsx`, `packages/app-core/src/ui/platform-style.ts`, `packages/app-core/src/ui/quote-preview.tsx`, `packages/app-core/src/ui/review-card.tsx`

## Hot-Zone Source Files (81)

- `apps/server/.env.example` (#1009)
- `apps/server/compose.yaml` (#1009)
- `apps/server/src/config.ts` (#1009)
- `apps/server/src/gateway.ts` (#1009)
- `apps/server/src/main.ts` (#1009)
- `apps/server/src/server.ts` (#1009)
- `package.json` (#1000)
- `packages/app-core/src/screens/chat-appearance-screen.tsx` (#957)
- `packages/app-core/src/screens/chat-files.ts` (#1009)
- `packages/app-core/src/screens/chat-screen.tsx` (#1009)
- `packages/app-core/src/screens/chat/styles.ts` (#957)
- `packages/app-core/src/screens/chat/use-chat-attachments.ts` (#1009)
- `packages/app-core/src/screens/message-actions.tsx` (#1061)
- `packages/app-core/src/screens/session-context-menu-modal.tsx` (#1061)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#1009)
- `packages/app-core/src/screens/workspace-files-panel.tsx` (#1009)
- `packages/app-core/src/services/connection.ts` (#1061, #1009)
- `packages/app-core/src/services/cursor.ts` (#1061)
- `packages/app-core/src/services/inbound-share-apply.ts` (#1009)
- `packages/app-core/src/services/remote-runtime.ts` (#1061)
- `packages/app-core/src/state/connection-actions.ts` (#1061)
- `packages/app-core/src/state/event-reducer.ts` (#1061)
- `packages/app-core/src/state/session-actions.ts` (#1061)
- `packages/app-core/src/state/session-event-actions.ts` (#1061)
- `packages/app-core/src/state/session-runtime.ts` (#1061)
- `packages/app-core/src/state/store-state.ts` (#1061)
- `packages/app-core/src/state/store.ts` (#1061)
- `packages/app-core/src/types.ts` (#1061)
- `packages/app-core/src/ui/code-block.tsx` (#957)
- `packages/app-core/src/ui/components.tsx` (#957)
- `packages/app-core/src/ui/file-card.tsx` (#957)
- `packages/app-core/src/ui/platform-style.ts` (#957)
- `packages/app-core/src/ui/quote-preview.tsx` (#957)
- `packages/app-core/src/ui/review-card.tsx` (#957)
- `packages/client-core/src/acp-client.ts` (#1061)
- `packages/client-core/src/remote-gateway.ts` (#1009)
- `packages/client-core/src/workspace-download.ts` (#1009)
- `packages/plugin/package.json` (#990)
- `packages/plugin/scripts/build-bundles.mjs` (#990)
- `packages/plugin/src/acp/adapters/antigravity-acp.ts` (#1061)
- `packages/plugin/src/acp/adapters/antigravity/models.ts` (#1061)
- `packages/plugin/src/acp/adapters/auth-diagnostics.ts` (#1061)
- `packages/plugin/src/acp/adapters/claude-process.ts` (#1061)
- `packages/plugin/src/acp/adapters/cursor-process.ts` (#1061)
- `packages/plugin/src/acp/gateway.ts` (#1061)
- `packages/plugin/src/acp/history-events.ts` (#1061)
- `packages/plugin/src/acp/method-policy.ts` (#1061)
- `packages/plugin/src/acp/virtual-contract.ts` (#1061)
- `packages/plugin/src/acp/virtual-history.ts` (#1061)
- `packages/plugin/src/client-capabilities.ts` (#1061, #1009)
- `packages/plugin/src/client-connection.ts` (#1000)
- `packages/plugin/src/client-locale.ts` (#1011, #990)
- `packages/plugin/src/client-runtime-contract.ts` (#1009)
- `packages/plugin/src/client-runtime.ts` (#1009)
- `packages/plugin/src/client.ts` (#1060, #1017)
- `packages/plugin/src/client/control-result.ts` (#1060)
- `packages/plugin/src/client/header-clearance.ts` (#1017)
- `packages/plugin/src/client/login.ts` (#990)
- `packages/plugin/src/client/pairing.ts` (#990)
- `packages/plugin/src/client/presentation.ts` (#1011)
- `packages/plugin/src/client/settings.ts` (#990)
- `packages/plugin/src/client/shell.ts` (#1017, #990)
- `packages/plugin/src/client/workspaces.ts` (#1011, #990)
- `packages/plugin/src/codex/binary-discovery.ts` (#1060)
- `packages/plugin/src/connection-controller.ts` (#1009)
- `packages/plugin/src/control-runtime.ts` (#1060)
- `packages/plugin/src/harness-remote-bridge.ts` (#1009)
- `packages/plugin/src/ice-servers.ts` (#1000)
- `packages/plugin/src/model-share/host.ts` (#1056)
- `packages/plugin/src/remote-file-upload.ts` (#1009)
- `packages/plugin/src/remote-upload-client.ts` (#1009)
- `packages/plugin/src/server-connection.ts` (#1009, #1000)
- `packages/plugin/src/service.ts` (#1061, #1009)
- `packages/plugin/src/transport-upgrade.ts` (#1000)
- `packages/plugin/src/types.ts` (#1009)
- `packages/plugin/src/workspace-transfer-limits.ts` (#1009)
- `packages/plugin/src/workspace-upload.ts` (#1009)
- `packages/protocol/package.json` (#1009)
- `packages/protocol/src/format.ts` (#1009)
- `packages/protocol/src/index.ts` (#1061, #1009)
- `patches/werift@0.26.0.patch` (#1000)

## Recent Open Upstream Issues (Top 30)

- #1054: [Feature]: 评估升级 Expo SDK 58 / React Native 0.88，改善长会话滚动稳定性 [area: ui, compatibility, enhancement, performance, platform: android, platform: ios]
- #1047: [Bug]: [iOS 0.6.11] 空闲会话中聊天列表约 12Hz 在两个滚动位置间反复回跳（相距 836px，期间零请求） [area: ui, bug, platform: ios, status: needs-reproduction]
- #1044: [Bug]: 已发布的 ds-harness-remote-tui 0.6.11 在非 0.2.3-alpha.4 宿主上被 DSH 启动器版本检查禁用：13 行 disabled、Host 永远 pending [area: host, area: plugins, bug, compatibility]
- #1043: [Feature]: 支持用户自定义第三方 DSH 插件的 Remote RPC 转发白名单 [area: host, area: plugins, area: ui, compatibility, enhancement, security]
- #1037: [Bug]: Remote Web 连接 Codex 时，TURN 下工作区大图持续转圈并加载失败，切换 Relay 后正常 [area: connection, area: host, bug, platform: ios, platform: web, status: needs-info]
- #1026: [Bug]: 跨设备模型共享流缓冲上限（512 chunk）过低，thinking 模型突发输出时触发 MODEL_SHARE_BUFFER_LIMIT [area: connection, area: host, area: plugins, bug, performance]
- #1024: [Bug]: /ds-harness-remote/settings.get 与 /status 各重复请求 2 次，4 次累计 17.1s [area: host, area: plugins, area: ui, bug, performance]
- #1023: [Feature]: Self-hosted Server: reauthorize a headless Host without allowing new enrollment [area: host, area: server, enhancement, question, security]
- #1008: [Feature]: 移动端显示 DeepSeek 官方账户余额 [area: host, area: ui, enhancement, platform: android, platform: ios]
- #1007: [Bug]: [Desktop 0.3.0-rc.1] 侧栏没有 Remote：dist/client.js 仍是旧式裸 IIFE，未使用 window.__ModuleLoader__.load [area: host, area: plugins, area: ui, bug, compatibility, status: needs-info]
- #1005: [Bug]: 桌面端切到远端后，会话已切换，侧边栏仍显示本机「本地内核」且缺少远端「最近活动」 [area: host, area: plugins, area: ui, compatibility, enhancement, question]
- #998: [Feature]: Brazilian Portuguese (pt-BR) for the Android and iOS app [area: ui, enhancement, platform: android, platform: ios]
- #996: [性能]: Host 与 React Native 客户端高频热路径排查（按触发频率排序） [area: connection, area: host, area: plugins, area: ui, enhancement, performance, platform: android, platform: ios]
- #980: [Bug]: 远程工作台 UI 全面排查与修复：统一各页面的视觉层级、布局与交互反馈 [area: host, area: plugins, area: ui, bug]
- #965: ICE 配置获取失败时会静默兜底到 stun.l.google.com（国内不可达），而不是明确失败 [area: connection, area: host, bug, compatibility, enhancement, status: upstream]
- #960: [Bug]: 0.6.11 在 DSH 0.3.0-rc.1 上桌面侧边栏无入口——客户端注册的 sidebar.footer 槽位不存在 [area: host, area: plugins, area: ui, bug, compatibility, status: needs-info]
- #873: [Bug]: ACP 与 AGY (Antigravity) 在移动端 App 使用体验现状问题梳理 [area: host, area: plugins, area: ui, bug, platform: android, platform: ios]
- #871: [Bug]: HarmonyOS PC (HMFS)：凭据锁硬链接被 EPERM 拒绝、私钥 0600 校验无法满足，Remote 无法初始化 [area: host, bug, compatibility]
- #865: [Feature]: @dsh-remote/webrtc这个包能发布出来吗 [area: connection, enhancement]
- #864: [Bug] 崩溃/断电后凭据文件被零填充：atomicWritePrivate 在 rename 前缺少 fsync [area: host, bug]
- #832: [Bug] 移动端 ask_user_question 卡片：「提交回答」很难点中——待答卡片被挤进 400pt 嵌套滚动区 [area: ui, bug, platform: android, platform: ios]
- #830: [Bug]: remote_* 工具无法操作 Codex 工作区：backend=codex 被输入校验拒绝（Invalid input），与 remote_list_workspaces 的返回矛盾 [area: host, area: plugins, bug, compatibility]
- #829: [Bug]: Windows 上 Store（MSIX）安装的 Codex 探测不到，Codex 域一直 CODEX_BINARY_UNAVAILABLE [area: host, area: plugins, bug, compatibility]
- #827: [Bug]: [Android][0.6.9] 拍照返回后提示重新连接，刚拍的照片从输入框丢失（主机侧观测到 7 次 CONNECTION_REPLACED） [area: connection, area: ui, bug, compatibility, platform: android]
- #826: [Bug][v0.6.9] Host↔Server 控制连接心跳精确 3×25s 超时（silentMs 75014~75019），credential_refresh 重试把恢复拖到 196 秒 [area: connection, area: host, bug, performance]
- #769: [Feature]: 远程通信与 Relay 传输系统性优化建议（会话分页增量、优先级队列、二进制压缩协议与多网卡直连治理） [area: connection, area: host, area: server, compatibility, enhancement, performance, platform: android, platform: ios, platform: web]
- #746: Hosted installer fails with user-managed Node and mixed pnpm stores [area: host, area: server, bug, compatibility, documentation]
- #739: [Bug]: 事件序列模型失效 [area: connection, area: host, area: ui, bug, compatibility, platform: android]
- #698: [Bug][Android] 切后台/息屏即断：WebRTC 数据通道被系统冻结，主机侧确认为对端主动关闭（821 次全为 WebRTC data channel closed.） [area: connection, bug, platform: android, status: needs-info]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
