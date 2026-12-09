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
| `.github/workflows` | #772, #756 |
| `apps/android` | #839, #756 |
| `apps/android/plugins` | #839, #756 |
| `apps/harmony` | #810, #779, #756 |
| `fixtures/protocol` | #788 |
| `packages/app-core` | #839 |
| `packages/app-core/src/lib` | #844, #839, #779, #756 |
| `packages/app-core/src/locales` | #839, #794 |
| `packages/app-core/src/screens` | #839, #794, #779, #756, #747 |
| `packages/app-core/src/services` | #839, #794, #747 |
| `packages/app-core/src/state` | #779, #747 |
| `packages/client-core/src` | #779, #770, #747 |
| `packages/crypto` | #849 |
| `packages/crypto/src` | #849 |
| `packages/plugin/src` | #842, #788, #779, #778, #776, #770, #747, #682 |
| `packages/plugin/src/acp` | #747 |
| `packages/plugin/src/client` | #788, #778 |
| `packages/plugin/src/model-share` | #788 |
| `packages/protocol` | #849 |
| `packages/protocol/src` | #849, #788, #779, #747 |
| `packages/webrtc/src` | #849, #770 |
| `scripts/check-repository-contracts.mjs` | #788 |
| `scripts/install.sh` | #772 |
| `scripts/verify-install-migration.sh` | #772 |

## Active Upstream Open PRs (15)

### #849: refactor(protocol): consolidate base64url codec in @dsh-remote/protocol
- Author: `@dreamfarer-space` | Branch: `upstream/consolidate-base64url-protocol`
- Touched files: `packages/crypto/package.json`, `packages/crypto/src/index.ts`, `packages/crypto/src/noise.ts`, `packages/crypto/tests/crypto.test.ts`, `packages/protocol/package.json`, `packages/protocol/src/base64url.ts`, `packages/protocol/src/index.ts`, `packages/protocol/tests/base64url.test.ts`, `packages/webrtc/src/adaptive-transport.ts`, `packages/webrtc/src/index.ts`

### #844: perf(app-core): index sessions and parent paths in workspace-tree
- Author: `@dreamfarer-space` | Branch: `upstream/workspace-tree-indexing`
- Touched files: `packages/app-core/src/lib/workspace-tree.ts`, `packages/app-core/tests/workspace-tree.test.ts`

### #842: perf(plugin): use platform-safe Dirent fast-path and bounded concurrent lstat in WorkspaceBridge
- Author: `@dreamfarer-space` | Branch: `upstream/workspace-bridge-dirent-bounded-lstat`
- Touched files: `packages/plugin/src/workspace-bridge.ts`, `packages/plugin/tests/codex-workspace-bridge.test.ts`

### #839: feat(android): accept system shares into the chat composer
- Author: `@zzalancelot` | Branch: `feat/android-system-share`
- Touched files: `apps/android/app.json`, `apps/android/plugins/remote-foreground-service/RemoteForegroundServicePackage.kt`, `apps/android/plugins/remote-foreground-service/RemoteShareIntentModule.kt`, `apps/android/plugins/with-remote-foreground-service.js`, `packages/app-core/App.tsx`, `packages/app-core/src/lib/navigation.ts`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, _(+9 more)_

### #810: fix(harmony): inline host-local images, background notifications, in-app file links
- Author: `@chengxuyuanXie` | Branch: `fix/harmony-inline-images-notifications`
- Touched files: `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets`, `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`

### #794: fix: App 端 UI 适配 DS-Bot 0.4.5+/0.4.6：busy 排队/插话、委派状态与等待时间戳
- Author: `@sailtrack410` | Branch: `fix/issue-791`
- Touched files: `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/bot/conversation.tsx`, `packages/app-core/src/screens/bot/styles.ts`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/src/services/bot-catalog.ts`, `packages/app-core/tests/bot-catalog.test.ts`

### #788: feat: 支持在 Remote 设备之间共享模型
- Author: `@musdrop` | Branch: `feature/model-sharing`
- Touched files: `docs/README.md`, `docs/model-sharing.md`, `docs/protocol.md`, `fixtures/protocol/v1/control/model-share.json`, `fixtures/protocol/v1/manifest.json`, `packages/plugin/src/cli.ts`, `packages/plugin/src/client-capabilities.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client/model-sharing.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/config.ts`, `packages/plugin/src/control-runtime.ts`, `packages/plugin/src/identity-store.ts`, _(+34 more)_

### #779: fix(plugin): 默认过滤 DSH harness session/list 已归档会话并支持按需拉取
- Author: `@vccddd` | Branch: `agent/issue-768-bug-dsh-harness-session-list-archive`
- Touched files: `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `docs/protocol.md`, `packages/app-core/src/lib/workspace-sessions.ts`, `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/src/state/store.ts`, `packages/app-core/src/state/workspace-actions.ts`, `packages/app-core/tests/error-banner.test.ts`, `packages/app-core/tests/fast-browse.test.ts`, `packages/client-core/src/harness-alpha-client.ts`, _(+12 more)_

### #778: fix(plugin): fall back to the RPC carrier when the control route is rejected
- Author: `@sailtrack410` | Branch: `fix/issue-481`
- Touched files: `packages/plugin/src/client.ts`, `packages/plugin/src/client/control-channel.ts`, `packages/plugin/src/control-route.ts`, `packages/plugin/src/index.ts`, `packages/plugin/tests/client-control-fallback.test.ts`, `packages/plugin/tests/control-channel.test.ts`, `packages/plugin/tests/control-runtime.test.ts`, `packages/plugin/tests/plugin-lifecycle.test.ts`

### #776: fix(plugin): let session/list and session/message run without a workspaceId
- Author: `@sailtrack410` | Branch: `fix/issue-587`
- Touched files: `packages/plugin/src/remote-session-tools.ts`, `packages/plugin/src/remote-tools.ts`, `packages/plugin/tests/remote-session-tools.test.ts`

### #772: fix: install the pnpm DSH uses so the profile store matches
- Author: `@sailtrack410` | Branch: `fix/installer-pnpm-12`
- Touched files: `.github/workflows/ci.yml`, `docs/installation.md`, `docs/installation.zh.md`, `scripts/install.sh`, `scripts/verify-install-migration.sh`

### #770: fix(plugin): 修复多会话下 Relay 建连并发 session/list 触发背压断连
- Author: `@vccddd` | Branch: `agent/issue-766-bug-1290-relay-4-session-list-relay-`
- Touched files: `packages/client-core/src/harness-alpha-client.ts`, `packages/client-core/tests/client-core.test.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/service.ts`, `packages/plugin/src/session-list-cache.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/plugin/tests/session-list-cache.test.ts`, `packages/webrtc/src/index.ts`, `packages/webrtc/src/serial-send.ts`, `packages/webrtc/src/websocket-backpressure.ts`, `packages/webrtc/tests/serial-send.test.ts`

### #756: test: 清理无效与重复测试并补齐 Android/HarmonyOS CI 校验入口
- Author: `@vccddd` | Branch: `agent/issue-752-bug-ci`
- Touched files: `.github/workflows/harmony-hap.yml`, `CONTRIBUTING.md`, `CONTRIBUTING.zh.md`, `apps/android/package.json`, `apps/android/plugins/remote-notification-strings.cjs`, `apps/android/tests/live-task-notification-locales.test.ts`, `apps/harmony/entry/src/ohosTest/ets/testrunner/OpenHarmonyTestRunner.ets`, `apps/harmony/entry/src/ohosTest/module.json5`, `apps/harmony/scripts/run-ohos-test.sh`, `apps/harmony/tests/run-ohos-test.test.ts`, `docs/TODO.md`, `docs/harmony-client.md`, `packages/app-core/src/lib/gated-store.ts`, `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/tests/navigation.test.ts`

### #747: fix(acp): 补齐 ACP 事件序列与历史水位线模型，修复长会话重放重复、运行态卡死与滚动下拽
- Author: `@vccddd` | Branch: `agent/issue-739-bug`
- Touched files: `docs/protocol.md`, `packages/app-core/src/screens/chat/use-chat-scroll.ts`, `packages/app-core/src/services/cursor.ts`, `packages/app-core/src/state/acp-backend-helpers.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-event-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/tests/cursor-frame.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/app-core/tests/use-chat-scroll-tail.test.ts`, `packages/client-core/src/acp-client.ts`, `packages/client-core/tests/acp-client.test.ts`, `packages/plugin/src/acp/gateway.ts`, _(+11 more)_

### #682: fix(plugin): 隔离普通 Node Host 原生 WebRTC 到子进程并在崩溃时回退 werift
- Author: `@vccddd` | Branch: `agent/issue-594-bug-musl-aarch64-wrtc-peerconnection`
- Touched files: `README.ja.md`, `README.md`, `README.zh.md`, `docs/network.md`, `packages/plugin/src/native-rtc-helper.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/werift-rtc.ts`, `packages/plugin/tests/native-rtc-node-probe.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/plugin/tests/werift-rtc.test.ts`

## Hot-Zone Source Files (111)

- `.github/workflows/ci.yml` (#772)
- `.github/workflows/harmony-hap.yml` (#756)
- `apps/android/app.json` (#839)
- `apps/android/package.json` (#756)
- `apps/android/plugins/remote-foreground-service/RemoteForegroundServicePackage.kt` (#839)
- `apps/android/plugins/remote-foreground-service/RemoteShareIntentModule.kt` (#839)
- `apps/android/plugins/remote-notification-strings.cjs` (#756)
- `apps/android/plugins/with-remote-foreground-service.js` (#839)
- `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets` (#810)
- `apps/harmony/entry/src/main/ets/net/HarnessClient.ets` (#810, #779)
- `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets` (#779)
- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#810)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#810, #779)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#810)
- `apps/harmony/entry/src/ohosTest/ets/testrunner/OpenHarmonyTestRunner.ets` (#756)
- `apps/harmony/entry/src/ohosTest/module.json5` (#756)
- `apps/harmony/scripts/run-ohos-test.sh` (#756)
- `fixtures/protocol/v1/control/model-share.json` (#788)
- `fixtures/protocol/v1/manifest.json` (#788)
- `packages/app-core/App.tsx` (#839)
- `packages/app-core/src/lib/gated-store.ts` (#756)
- `packages/app-core/src/lib/navigation.ts` (#839)
- `packages/app-core/src/lib/workspace-sessions.ts` (#779)
- `packages/app-core/src/lib/workspace-tree.ts` (#844)
- `packages/app-core/src/locales/de-DE.ts` (#839, #794)
- `packages/app-core/src/locales/en-US.ts` (#839, #794)
- `packages/app-core/src/locales/es-ES.ts` (#839, #794)
- `packages/app-core/src/locales/fr-FR.ts` (#839, #794)
- `packages/app-core/src/locales/ja-JP.ts` (#839, #794)
- `packages/app-core/src/locales/ru-RU.ts` (#839, #794)
- `packages/app-core/src/locales/uk-UA.ts` (#839, #794)
- `packages/app-core/src/locales/zh-CN.ts` (#839, #794)
- `packages/app-core/src/locales/zh-TW.ts` (#839, #794)
- `packages/app-core/src/screens/bot/conversation.tsx` (#794)
- `packages/app-core/src/screens/bot/styles.ts` (#794)
- `packages/app-core/src/screens/chat-files.ts` (#839)
- `packages/app-core/src/screens/chat-screen.tsx` (#839)
- `packages/app-core/src/screens/chat/messages.tsx` (#794)
- `packages/app-core/src/screens/chat/use-chat-scroll.ts` (#747)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#839, #779, #756)
- `packages/app-core/src/services/bot-catalog.ts` (#794)
- `packages/app-core/src/services/cursor.ts` (#747)
- `packages/app-core/src/services/inbound-share-apply.ts` (#839)
- `packages/app-core/src/services/inbound-share.ts` (#839)
- `packages/app-core/src/services/share-intent.ts` (#839)
- `packages/app-core/src/state/acp-backend-helpers.ts` (#747)
- `packages/app-core/src/state/connection-actions.ts` (#779, #747)
- `packages/app-core/src/state/session-actions.ts` (#779, #747)
- `packages/app-core/src/state/session-event-actions.ts` (#747)
- `packages/app-core/src/state/session-runtime.ts` (#779, #747)
- `packages/app-core/src/state/store-state.ts` (#779, #747)
- `packages/app-core/src/state/store.ts` (#779)
- `packages/app-core/src/state/workspace-actions.ts` (#779)
- `packages/client-core/src/acp-client.ts` (#747)
- `packages/client-core/src/harness-alpha-client.ts` (#779, #770)
- `packages/client-core/src/remote-gateway.ts` (#779)
- `packages/crypto/package.json` (#849)
- `packages/crypto/src/index.ts` (#849)
- `packages/crypto/src/noise.ts` (#849)
- `packages/plugin/src/acp/gateway.ts` (#747)
- `packages/plugin/src/acp/history-events.ts` (#747)
- `packages/plugin/src/acp/peer-bridge.ts` (#747)
- `packages/plugin/src/acp/virtual-contract.ts` (#747)
- `packages/plugin/src/acp/virtual-live.ts` (#747)
- `packages/plugin/src/cli.ts` (#788)
- `packages/plugin/src/client-capabilities.ts` (#788, #747)
- `packages/plugin/src/client-locale.ts` (#788)
- `packages/plugin/src/client-runtime-contract.ts` (#747)
- `packages/plugin/src/client-runtime.ts` (#788, #747)
- `packages/plugin/src/client.ts` (#778)
- `packages/plugin/src/client/control-channel.ts` (#778)
- `packages/plugin/src/client/model-sharing.ts` (#788)
- `packages/plugin/src/client/settings.ts` (#788)
- `packages/plugin/src/client/shell.ts` (#788)
- `packages/plugin/src/config.ts` (#788)
- `packages/plugin/src/control-route.ts` (#778)
- `packages/plugin/src/control-runtime.ts` (#788)
- `packages/plugin/src/harness-remote-bridge.ts` (#779, #770)
- `packages/plugin/src/identity-store.ts` (#788)
- `packages/plugin/src/index.ts` (#788, #779, #778)
- `packages/plugin/src/model-share/adapter.ts` (#788)
- `packages/plugin/src/model-share/borrower-coordinator.ts` (#788)
- `packages/plugin/src/model-share/borrower.ts` (#788)
- `packages/plugin/src/model-share/ephemeral-store.ts` (#788)
- `packages/plugin/src/model-share/failures.ts` (#788)
- `packages/plugin/src/model-share/host.ts` (#788)
- `packages/plugin/src/model-share/index.ts` (#788)
- `packages/plugin/src/model-share/policy.ts` (#788)
- `packages/plugin/src/model-share/protocol.ts` (#788)
- `packages/plugin/src/model-share/settings-store.ts` (#788)
- `packages/plugin/src/native-rtc-helper.ts` (#682)
- `packages/plugin/src/remote-session-tools.ts` (#776)
- `packages/plugin/src/remote-tools.ts` (#776)
- `packages/plugin/src/rpc-router.ts` (#788)
- `packages/plugin/src/server-connection.ts` (#770, #682)
- `packages/plugin/src/service.ts` (#788, #779, #770, #747)
- `packages/plugin/src/session-list-cache.ts` (#779, #770)
- `packages/plugin/src/session-transfer.ts` (#779)
- `packages/plugin/src/werift-rtc.ts` (#682)
- `packages/plugin/src/workspace-bridge.ts` (#842)
- `packages/protocol/package.json` (#849)
- `packages/protocol/src/base64url.ts` (#849)
- `packages/protocol/src/index.ts` (#849, #788, #779, #747)
- `packages/protocol/src/model-share.ts` (#788)
- `packages/webrtc/src/adaptive-transport.ts` (#849)
- `packages/webrtc/src/index.ts` (#849, #770)
- `packages/webrtc/src/serial-send.ts` (#770)
- `packages/webrtc/src/websocket-backpressure.ts` (#770)
- `scripts/check-repository-contracts.mjs` (#788)
- `scripts/install.sh` (#772)
- `scripts/verify-install-migration.sh` (#772)

## Recent Open Upstream Issues (Top 30)

- #850: [Feature]: 为 remote_* 工具补充模型选择能力（remote_list_models / remote_select_model） [area: host, area: plugins, enhancement]
- #837: [Bug]: [0.6.9] DSH 引擎 0.2.3-alpha.3+ 模型目录端点迁移（session/modelCatalog → models/catalog）未适配，手机端模型列表加载失败 [area: connection, area: host, bug, compatibility]
- #836: [Bug] 仅能经 HTTP 代理出网的 Linux / 容器环境：Host 控制连接（ws）不使用 HTTPS_PROXY，设备永久离线（0.6.9） [area: connection, area: host, bug, compatibility]
- #832: [Bug] 移动端 ask_user_question 卡片：「提交回答」很难点中——待答卡片被挤进 400pt 嵌套滚动区 [area: ui, bug, platform: android, platform: ios]
- #831: bundle-in-use 使已启用 bundle 的更新必然失败：remove 被拒、错误不可操作、无诊断 [area: host, area: plugins, bug, compatibility, status: upstream]
- #830: [Bug]: remote_* 工具无法操作 Codex 工作区：backend=codex 被输入校验拒绝（Invalid input），与 remote_list_workspaces 的返回矛盾 [area: host, area: plugins, bug, compatibility]
- #829: [Bug]: Windows 上 Store（MSIX）安装的 Codex 探测不到，Codex 域一直 CODEX_BINARY_UNAVAILABLE [area: host, area: plugins, bug, compatibility]
- #827: [Bug]: [Android][0.6.9] 拍照返回后提示重新连接，刚拍的照片从输入框丢失（主机侧观测到 7 次 CONNECTION_REPLACED） [area: connection, area: ui, bug, compatibility, platform: android]
- #826: [Bug][v0.6.9] Host↔Server 控制连接心跳精确 3×25s 超时（silentMs 75014~75019），credential_refresh 重试把恢复拖到 196 秒 [area: connection, area: host, bug, performance]
- #817: [Bug]: 官方托管服务端（有 TURN）下，客户端约 5s 即回落中继（短于下发的 8s 预算），且 TURN 尝试无日志痕迹 [area: connection, area: host, bug, compatibility, enhancement, platform: android, status: upstream]
- #812: [Bug]: Windows 局域网(LAN)传输断开后不会自动重连，必须手动点击 [area: connection, area: host, bug, status: needs-info]
- #791: App 端 UI 适配 DS-Bot 0.4.5+/0.4.6：busy 排队/插话、委派状态与等待时间戳 [area: plugins, area: ui, compatibility, enhancement, platform: android, platform: ios]
- #789: [Proposal] 评估将 Pi 后端指向 @openma/pi-acp（进程内 SDK、fork/delegation、完整历史回放）——邀请讨论 [area: host, area: plugins, compatibility, enhancement]
- #783: [Feature]: Web 端可配置 Enter 发送 / Shift+Enter 换行，并增加 Enter 换行、Ctrl+Enter 换行等选项 [area: ui, enhancement, platform: web]
- #782: [Feature]: Web 端应显示当前会话运行模式（PTC / 标准等），避免 MCP 上下文占用失控 [area: ui, enhancement, platform: web]
- #781: [Feature]: 是否考虑引入跨端模型借出 / 借用功能（已在我自己的fork上实现） [area: connection, area: host, area: plugins, enhancement]
- #769: [Feature]: 远程通信与 Relay 传输系统性优化建议（会话分页增量、优先级队列、二进制压缩协议与多网卡直连治理） [area: connection, area: host, area: server, compatibility, enhancement, performance, platform: android, platform: ios, platform: web]
- #768: [Bug]: DSH harness 主链路转发 session/list 未过滤 archivedSessionIds，已归档会话仍全量下发（关联 #766） [area: connection, area: host, bug, compatibility, performance, platform: android]
- #766: [Bug]: 会话数较多（~1290条）时，Relay 建连并发 4 次全量 session/list 触发背压/断流，导致 Relay 始终无法发送消息（LAN 正常） [area: connection, area: host, area: server, bug, compatibility, performance, platform: android]
- #758: composer inline/stacked 闸门在 #744 之后仍遗留的问题 [area: ui, bug, platform: android, platform: ios]
- #752: [Bug]: 测试治理：清理无效与重复测试，补齐 CI 测试入口 [area: ui, bug, enhancement, platform: android, platform: ios]
- #746: Hosted installer fails with user-managed Node and mixed pnpm stores [area: host, area: server, bug, compatibility, documentation]
- #739: [Bug]: 事件序列模型失效 [area: connection, area: host, area: ui, bug, compatibility, platform: android]
- #736: [Bug][Android] 回复中的段落/列表项无法跨块选择，只能一段一段复制（RN 选区绑定单个 Text；电脑端正常） [area: ui, bug, enhancement, platform: android, platform: ios]
- #698: [Bug][Android] 切后台/息屏即断：WebRTC 数据通道被系统冻结，主机侧确认为对端主动关闭（821 次全为 WebRTC data channel closed.） [area: connection, bug, platform: android, status: needs-info]
- #666: [Bug]: DSH Go移动端扫码授权失败 [area: connection, area: host, bug, compatibility, platform: android, status: needs-info]
- #594: [Bug] musl/aarch64 上原生 wrtc 建 PeerConnection 段错误，直接把 Host 进程带走（0.6.7） [area: connection, area: host, bug, compatibility, status: upstream]
- #186: [Proposal] 建立 ds-harness-remote 自有的 Remote Plugin 体系 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: web]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
