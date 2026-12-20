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
| `.github/scripts` | #1078 |
| `.github/workflows` | #1078 |
| `apps/android/plugins` | #1081 |
| `apps/harmony` | #1083, #1073 |
| `apps/server` | #1009 |
| `apps/server/src` | #1069, #1009 |
| `packages/app-core/src/screens` | #1081, #1009, #957 |
| `packages/app-core/src/services` | #1009 |
| `packages/app-core/src/ui` | #1081, #957 |
| `packages/client-core/src` | #1009 |
| `packages/plugin` | #990 |
| `packages/plugin/src` | #1082, #1079, #1075, #1069, #1068, #1060, #1017, #1009, #990 |
| `packages/plugin/src/client` | #1068, #1060, #1017, #990 |
| `packages/plugin/src/codex` | #1060 |
| `packages/plugin/src/model-share` | #1056 |
| `packages/protocol` | #1009 |
| `packages/protocol/src` | #1009 |

## Active Upstream Open PRs (15)

### #1083: feat(harmony): 补齐 DS-Bot、排队队列、Markdown 与会话交互
- Author: `@lzl19900514` | Branch: `harmony-fixes`
- Touched files: `apps/harmony/.gitignore`, `apps/harmony/entry/src/main/ets/net/BotCatalog.ets`, `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/BotAvatar.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`, `apps/harmony/entry/src/main/ets/services/ImagePicker.ets`, `apps/harmony/entry/src/main/ets/services/KeepAlive.ets`, `apps/harmony/entry/src/main/ets/ui/BotAvatar.ets`, `apps/harmony/entry/src/main/ets/ui/MarkdownView.ets`, `apps/harmony/entry/src/main/ets/ui/PluginSettingsPage.ets`, `apps/harmony/entry/src/main/ets/util/BotAvatarGeometry.ets`, `apps/harmony/entry/src/main/ets/util/LocalFileLink.ets`, `apps/harmony/entry/src/main/ets/util/Markdown.ets`, _(+14 more)_

### #1082: feat(plugin): add sanitized control connection close and handshake phase logs
- Author: `@luojiyin1987` | Branch: `fix/control-connection-observability-1066`
- Touched files: `packages/plugin/src/server-api.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/tests/server-api.test.ts`, `packages/plugin/tests/server-connection.test.ts`

### #1081: fix(android): 聊天页长按后直接跨段拖选同轮助手正文
- Author: `@liguobao` | Branch: `fix/turn-selection-scope`
- Touched files: `apps/android/plugins/remote-foreground-service/InlineSelection.kt`, `apps/android/plugins/remote-foreground-service/RemoteProcessTextModule.kt`, `apps/android/plugins/with-remote-foreground-service.js`, `packages/app-core/src/screens/chat-process.ts`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/src/ui/selectable-text.tsx`, `packages/app-core/src/ui/selection-helpers.ts`, `packages/app-core/tests/chat-process.test.ts`, `packages/app-core/tests/multiline-selection.test.ts`

### #1079: fix(plugin): preserve session projection kind when stripping archived rows
- Author: `@luojiyin1987` | Branch: `fix/archived-session-projection-kind-1076`
- Touched files: `packages/plugin/src/remote-typert-gateway.ts`, `packages/plugin/src/session-list-cache.ts`, `packages/plugin/tests/remote-typert-gateway.test.ts`, `packages/plugin/tests/session-list-cache.test.ts`

### #1078: ci: 巡检 Issue 和 PR 可疑命令并通知维护者
- Author: `@liguobao` | Draft: yes | Branch: `codex/comment-alerts`
- Touched files: `.github/scripts/comment_watch.py`, `.github/scripts/test_comment_watch.py`, `.github/workflows/comment-watch.yml`, `.github/workflows/repository-contracts.yml`

### #1075: fix(plugin): keep Host status read-only
- Author: `@gongfpp` | Branch: `fix/1074-status-read-only`
- Touched files: `packages/plugin/src/cli.ts`, `packages/plugin/tests/cli.test.ts`

### #1073: feat(harmony): 支持尖括号与裸路径本地文件链接并保护行内代码示例
- Author: `@chengxuyuanXie` | Branch: `feat/harmony-local-file-links`
- Touched files: `apps/harmony/entry/src/main/ets/pages/Index.ets`

### #1069: feat(server): reauthorize existing headless Host without new enrollment (#1023)
- Author: `@karlmoriaty` | Branch: `feat/server-reauthorize-host`
- Touched files: `apps/server/README.md`, `apps/server/README.zh.md`, `apps/server/src/server.ts`, `apps/server/src/store.ts`, `apps/server/tests/server.test.ts`, `docs/plugin-integration.md`, `docs/protocol.md`, `packages/plugin/src/cli.ts`, `packages/plugin/src/server-api.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/tests/cli.test.ts`, `packages/plugin/tests/server-api.test.ts`, `packages/plugin/tests/server-connection.test.ts`

### #1068: feat(plugin): add Host-local third-party RPC allowlist (#1043)
- Author: `@karlmoriaty` | Branch: `feat/plugin-rpc-allowlist`
- Touched files: `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime-contract.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/config.ts`, `packages/plugin/src/control-runtime.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/index.ts`, `packages/plugin/src/remote-rpc-allowlist.ts`, `packages/plugin/src/service.ts`, `packages/plugin/tests/client-attention.test.ts`, `packages/plugin/tests/client-runtime.test.ts`, `packages/plugin/tests/config.test.ts`, _(+9 more)_

### #1060: perf(plugin): coalesce startup control reads and backend probes (#1024)
- Author: `@karlmoriaty` | Branch: `fix/plugin-control-dedupe`
- Touched files: `packages/plugin/src/client.ts`, `packages/plugin/src/client/control-result.ts`, `packages/plugin/src/client/host-mention.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/codex/binary-discovery.ts`, `packages/plugin/src/control-runtime.ts`, `packages/plugin/tests/client-control-reads.test.ts`, `packages/plugin/tests/codex-domain.test.ts`, `packages/plugin/tests/control-runtime.test.ts`, `packages/plugin/tests/host-mention.test.ts`, `packages/plugin/tests/sidebar-account-entry.test.ts`, `packages/plugin/tests/workspace-selection-resume.test.ts`

### #1056: fix(model-share): raise chunk buffer ceiling and drain in bounded batches (#1026)
- Author: `@ashishdhillon` | Branch: `fix/model-share-chunk-buffer-limit-1026`
- Touched files: `packages/plugin/src/model-share/host.ts`, `packages/plugin/tests/model-share.test.ts`

### #1017: fix(plugin): keep the Desktop remote status strip clear of titlebar controls
- Author: `@zzalancelot` | Branch: `fix/desktop-remote-header-clearance`
- Touched files: `packages/plugin/src/client.ts`, `packages/plugin/src/client/header-clearance.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/tests/header-clearance.test.ts`

### #1009: feat(server): add configurable TURN/Relay upload limit
- Author: `@Yubiao-Li` | Branch: `feat/server-configurable-relay-upload-limit`
- Touched files: `apps/server/.env.example`, `apps/server/README.md`, `apps/server/README.zh.md`, `apps/server/compose.yaml`, `apps/server/src/config.ts`, `apps/server/src/gateway.ts`, `apps/server/src/main.ts`, `apps/server/src/server.ts`, `apps/server/tests/server.test.ts`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/app-core/src/screens/chat-files.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/use-chat-attachments.ts`, `packages/app-core/src/screens/workspace-file-viewer.tsx`, _(+27 more)_

### #990: fix(plugin): 对齐远程工作台登录、配对与主机目录选择界面
- Author: `@hairyfbot` | Branch: `dsh/rework-remote-workbench-ui`
- Touched files: `packages/plugin/package.json`, `packages/plugin/scripts/build-bundles.mjs`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client/login.ts`, `packages/plugin/src/client/pairing.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/workspaces.ts`

### #957: style(app-core): unify hairline borders, continuous corners, and inline elevation
- Author: `@dreamfarer-space` | Branch: `upstream/unify-borders-corners-elevation`
- Touched files: `packages/app-core/src/screens/chat-appearance-screen.tsx`, `packages/app-core/src/screens/chat/styles.ts`, `packages/app-core/src/ui/code-block.tsx`, `packages/app-core/src/ui/components.tsx`, `packages/app-core/src/ui/file-card.tsx`, `packages/app-core/src/ui/platform-style.ts`, `packages/app-core/src/ui/quote-preview.tsx`, `packages/app-core/src/ui/review-card.tsx`

## Hot-Zone Source Files (96)

- `.github/scripts/comment_watch.py` (#1078)
- `.github/scripts/test_comment_watch.py` (#1078)
- `.github/workflows/comment-watch.yml` (#1078)
- `.github/workflows/repository-contracts.yml` (#1078)
- `apps/android/plugins/remote-foreground-service/InlineSelection.kt` (#1081)
- `apps/android/plugins/remote-foreground-service/RemoteProcessTextModule.kt` (#1081)
- `apps/android/plugins/with-remote-foreground-service.js` (#1081)
- `apps/harmony/.gitignore` (#1083)
- `apps/harmony/entry/src/main/ets/net/BotCatalog.ets` (#1083)
- `apps/harmony/entry/src/main/ets/net/HarnessClient.ets` (#1083)
- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#1083, #1073)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#1083)
- `apps/harmony/entry/src/main/ets/services/BotAvatar.ets` (#1083)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#1083)
- `apps/harmony/entry/src/main/ets/services/ImagePicker.ets` (#1083)
- `apps/harmony/entry/src/main/ets/services/KeepAlive.ets` (#1083)
- `apps/harmony/entry/src/main/ets/ui/BotAvatar.ets` (#1083)
- `apps/harmony/entry/src/main/ets/ui/MarkdownView.ets` (#1083)
- `apps/harmony/entry/src/main/ets/ui/PluginSettingsPage.ets` (#1083)
- `apps/harmony/entry/src/main/ets/util/BotAvatarGeometry.ets` (#1083)
- `apps/harmony/entry/src/main/ets/util/LocalFileLink.ets` (#1083)
- `apps/harmony/entry/src/main/ets/util/Markdown.ets` (#1083)
- `apps/harmony/entry/src/main/ets/util/ModelSelection.ets` (#1083)
- `apps/harmony/entry/src/main/ets/util/QueuedPrompts.ets` (#1083)
- `apps/harmony/entry/src/main/ets/util/SlashMatches.ets` (#1083)
- `apps/harmony/entry/src/main/ets/util/UploadName.ets` (#1083)
- `apps/harmony/entry/src/main/module.json5` (#1083)
- `apps/harmony/entry/src/main/resources/rawfile/bot/characters.json` (#1083)
- `apps/harmony/entry/src/main/resources/rawfile/bot/LICENSE` (#1083)
- `apps/harmony/entry/src/main/resources/rawfile/bot/NOTICE` (#1083)
- `apps/server/.env.example` (#1009)
- `apps/server/compose.yaml` (#1009)
- `apps/server/src/config.ts` (#1009)
- `apps/server/src/gateway.ts` (#1009)
- `apps/server/src/main.ts` (#1009)
- `apps/server/src/server.ts` (#1069, #1009)
- `apps/server/src/store.ts` (#1069)
- `packages/app-core/src/screens/chat-appearance-screen.tsx` (#957)
- `packages/app-core/src/screens/chat-files.ts` (#1009)
- `packages/app-core/src/screens/chat-process.ts` (#1081)
- `packages/app-core/src/screens/chat-screen.tsx` (#1009)
- `packages/app-core/src/screens/chat/messages.tsx` (#1081)
- `packages/app-core/src/screens/chat/styles.ts` (#957)
- `packages/app-core/src/screens/chat/use-chat-attachments.ts` (#1009)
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
- `packages/app-core/src/ui/selectable-text.tsx` (#1081)
- `packages/app-core/src/ui/selection-helpers.ts` (#1081)
- `packages/client-core/src/remote-gateway.ts` (#1009)
- `packages/client-core/src/workspace-download.ts` (#1009)
- `packages/plugin/package.json` (#990)
- `packages/plugin/scripts/build-bundles.mjs` (#990)
- `packages/plugin/src/cli.ts` (#1075, #1069)
- `packages/plugin/src/client-capabilities.ts` (#1009)
- `packages/plugin/src/client-locale.ts` (#1068, #990)
- `packages/plugin/src/client-runtime-contract.ts` (#1068, #1009)
- `packages/plugin/src/client-runtime.ts` (#1009)
- `packages/plugin/src/client.ts` (#1060, #1017)
- `packages/plugin/src/client/control-result.ts` (#1060)
- `packages/plugin/src/client/header-clearance.ts` (#1017)
- `packages/plugin/src/client/host-mention.ts` (#1060)
- `packages/plugin/src/client/login.ts` (#990)
- `packages/plugin/src/client/pairing.ts` (#990)
- `packages/plugin/src/client/settings.ts` (#1068, #1060, #990)
- `packages/plugin/src/client/shell.ts` (#1017, #990)
- `packages/plugin/src/client/types.ts` (#1068, #1060)
- `packages/plugin/src/client/workspaces.ts` (#1060, #990)
- `packages/plugin/src/codex/binary-discovery.ts` (#1060)
- `packages/plugin/src/config.ts` (#1068)
- `packages/plugin/src/connection-controller.ts` (#1009)
- `packages/plugin/src/control-runtime.ts` (#1068, #1060)
- `packages/plugin/src/harness-remote-bridge.ts` (#1068, #1009)
- `packages/plugin/src/index.ts` (#1068)
- `packages/plugin/src/model-share/host.ts` (#1056)
- `packages/plugin/src/remote-file-upload.ts` (#1009)
- `packages/plugin/src/remote-rpc-allowlist.ts` (#1068)
- `packages/plugin/src/remote-typert-gateway.ts` (#1079)
- `packages/plugin/src/remote-upload-client.ts` (#1009)
- `packages/plugin/src/server-api.ts` (#1082, #1069)
- `packages/plugin/src/server-connection.ts` (#1082, #1069, #1009)
- `packages/plugin/src/service.ts` (#1068, #1009)
- `packages/plugin/src/session-list-cache.ts` (#1079)
- `packages/plugin/src/types.ts` (#1009)
- `packages/plugin/src/workspace-transfer-limits.ts` (#1009)
- `packages/plugin/src/workspace-upload.ts` (#1009)
- `packages/protocol/package.json` (#1009)
- `packages/protocol/src/format.ts` (#1009)
- `packages/protocol/src/index.ts` (#1009)

## Recent Open Upstream Issues (Top 30)

- #1076: [Bug]: Desktop Remote mode UI freezes after connecting — unhandled rejection "unreachable variant in session list projection block kind: undefined" [area: host, area: ui, bug, compatibility]
- #1074: [Bug]: ds-harness-remote status 不是只读：有一定概率会改写 device.json 设备名、临近过期时刷新凭据，并且 Host control 状态写死 [area: host, bug]
- #1066: [Bug]: dsh.r2049.cn 控制连接频繁超时 / 每 40–60 秒重连，手机端主机显示离线 [area: connection, area: host, area: server, bug, status: upstream]
- #1065: [Bug]: Android/Termux：硬链接被 SELinux（非文件系统）拒绝，DSH_REMOTE_STORAGE_HOME 无处可换，Remote 无法初始化 [area: connection, area: host, bug, compatibility]
- #1064: [Bug]: Windows 默认终端为 Windows Terminal 时，Codex App Server 启动/重试反复弹出空的终端窗口（npm codex.js 二次 spawn 未隐藏） [area: host, area: plugins, bug, compatibility, status: upstream]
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
