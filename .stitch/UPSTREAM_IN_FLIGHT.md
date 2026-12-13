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
| `apps/server/src` | #856 |
| `fixtures/pbt-traceability.json` | #862 |
| `package.json` | #862 |
| `packages/app-core/src/lib` | #858 |
| `packages/app-core/src/screens` | #958, #957, #858 |
| `packages/app-core/src/services` | #858, #856 |
| `packages/app-core/src/state` | #858 |
| `packages/app-core/src/ui` | #957 |
| `packages/client-core/src` | #861, #856 |
| `packages/crypto/src` | #857 |
| `packages/p2p/src` | #954 |
| `packages/plugin` | #862 |
| `packages/plugin/src` | #861, #859, #856, #776 |
| `packages/plugin/src/acp` | #955, #859 |
| `packages/plugin/src/client` | #861 |
| `packages/protocol/src` | #857 |
| `packages/webrtc/src` | #857, #856 |
| `scripts/check-pbt-traceability.mjs` | #862 |
| `scripts/check-repository-contracts.d.mts` | #862 |
| `scripts/e2e` | #854 |
| `scripts/formal-verify.mjs` | #862 |
| `scripts/pbt.d.mts` | #862 |
| `scripts/pbt.mjs` | #862 |

## Active Upstream Open PRs (12)

### #958: refactor(app-core): extract BotConversation hooks, pending dock, and overlays
- Author: `@dreamfarer-space` | Branch: `upstream/extract-bot-conversation-submodules`
- Touched files: `packages/app-core/src/screens/bot/conversation-list.tsx`, `packages/app-core/src/screens/bot/conversation-overlays.tsx`, `packages/app-core/src/screens/bot/conversation-pending-dock.tsx`, `packages/app-core/src/screens/bot/conversation-rows.ts`, `packages/app-core/src/screens/bot/conversation.tsx`, `packages/app-core/src/screens/bot/use-bot-conversation-composer.tsx`, `packages/app-core/src/screens/bot/use-bot-conversation-polling.ts`, `packages/app-core/src/screens/chat-process.ts`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/tests/bot-conversation-hooks.test.ts`, `packages/app-core/tests/bot-conversation-rows.test.ts`

### #957: style(app-core): unify hairline borders, continuous corners, and inline elevation
- Author: `@dreamfarer-space` | Branch: `upstream/unify-borders-corners-elevation`
- Touched files: `packages/app-core/src/screens/chat-appearance-screen.tsx`, `packages/app-core/src/screens/chat/styles.ts`, `packages/app-core/src/ui/code-block.tsx`, `packages/app-core/src/ui/components.tsx`, `packages/app-core/src/ui/file-card.tsx`, `packages/app-core/src/ui/platform-style.ts`, `packages/app-core/src/ui/quote-preview.tsx`, `packages/app-core/src/ui/review-card.tsx`

### #955: refactor(plugin): extract ACP virtual subsystems and declarative RPC router
- Author: `@dreamfarer-space` | Branch: `upstream/extract-acp-virtual-subsystems`
- Touched files: `packages/plugin/src/acp/virtual-harness.ts`, `packages/plugin/src/acp/virtual-history.ts`, `packages/plugin/src/acp/virtual-prompt-commands.ts`, `packages/plugin/src/acp/virtual-rpc-router.ts`, `packages/plugin/src/acp/virtual-workspace-sessions.ts`, `packages/plugin/tests/acp-virtual-subsystems.test.ts`

### #954: perf(p2p): stop retrying getStats for confirmed P2P pairs
- Author: `@dreamfarer-space` | Branch: `upstream/skip-confirmed-p2p-getstats-retry`
- Touched files: `packages/p2p/src/rtc-data-channel.ts`, `packages/p2p/tests/rtc-data-channel.test.ts`

### #862: test: 增加 PBT 家族与形式化状态机验证
- Author: `@Aa728848` | Branch: `test/pbt-formal-infra`
- Touched files: `README.ja.md`, `README.md`, `README.zh.md`, `apps/browser/tests/browser.pbt.test.ts`, `apps/harmony/tests/harmony.pbt.test.ts`, `apps/server/tests/server.pbt.test.ts`, `docs/CHANGELOG.md`, `docs/TODO.md`, `docs/compatibility.md`, `docs/compatibility.zh.md`, `fixtures/pbt-traceability.json`, `package.json`, `packages/app-core/tests/app-core.pbt.test.ts`, `packages/client-core/tests/client-core.pbt.test.ts`, `packages/crypto/tests/crypto.pbt.test.ts`, _(+14 more)_

### #861: refactor(client): 复用分块传输循环与客户端 UI 辅助
- Author: `@Aa728848` | Branch: `refactor/client-transfer-ui`
- Touched files: `packages/client-core/src/acp-client.ts`, `packages/client-core/src/chunked-transfer.ts`, `packages/client-core/src/codex-client.ts`, `packages/plugin/src/client/oauth-qr.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/virtual-peer-transfer.ts`, `packages/plugin/tests/settings-inline-signin.test.ts`

### #859: perf(host): 优化 ACP 历史读取与 Turn Diff 批量 IO
- Author: `@Aa728848` | Branch: `perf/host-acp-io`
- Touched files: `packages/plugin/src/acp/adapters/antigravity-process.ts`, `packages/plugin/src/acp/adapters/antigravity/transcript-watcher.ts`, `packages/plugin/src/acp/adapters/claude-process.ts`, `packages/plugin/src/acp/adapters/history-reader-pool.ts`, `packages/plugin/src/acp/adapters/isolated-process.ts`, `packages/plugin/src/acp/adapters/opencode-process.ts`, `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts`, `packages/plugin/src/workspace-git.ts`, `packages/plugin/src/workspace-turn-diff.ts`, `packages/plugin/tests/antigravity-transcript-watcher.test.ts`

### #858: perf(app-core): 优化历史归约、搜索与工作区树热路径
- Author: `@Aa728848` | Branch: `perf/app-core-hotpaths`
- Touched files: `packages/app-core/src/lib/workspace-tree.ts`, `packages/app-core/src/screens/chat/chat-search.ts`, `packages/app-core/src/services/cursor.ts`, `packages/app-core/src/state/event-reducer.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/tests/chat-search.test.ts`, `packages/app-core/tests/event-reducer.test.ts`, `packages/app-core/tests/markdown-incremental-parse.test.ts`, `packages/app-core/tests/workspace-tree.test.ts`

### #857: perf: 加速协议、加密与 RTC 分片热路径
- Author: `@Aa728848` | Branch: `perf/protocol-crypto`
- Touched files: `packages/crypto/src/index.ts`, `packages/crypto/src/node-chacha-poly.ts`, `packages/crypto/src/noise.ts`, `packages/protocol/src/base64.ts`, `packages/protocol/src/index.ts`, `packages/protocol/src/wire-json.ts`, `packages/protocol/tests/control-frame.test.ts`, `packages/protocol/tests/protocol.test.ts`, `packages/webrtc/src/rtc-chunking.ts`

### #856: security: 加固控制面、上传、路径与并发边界
- Author: `@Aa728848` | Branch: `security/fail-closed-concurrency`
- Touched files: `apps/server/src/gateway.ts`, `apps/server/src/server.ts`, `apps/server/src/store.ts`, `packages/app-core/src/services/native-chacha-poly.ts`, `packages/client-core/src/harness-alpha-client.ts`, `packages/plugin/src/control-route.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/host-pairing.ts`, `packages/plugin/src/loopback-host.ts`, `packages/plugin/src/remote-directory-browser.ts`, `packages/plugin/src/remote-file-download.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/server-credentials.ts`, `packages/plugin/src/workspace-path-guard.ts`, `packages/plugin/src/workspace-upload.ts`, _(+3 more)_

### #854: test(e2e): 增加真实 Host/客户端兼容矩阵
- Author: `@Aa728848` | Branch: `test/compat-e2e-matrix`
- Touched files: `apps/server/tests/e2e-compat.test.ts`, `docs/compatibility.md`, `docs/compatibility.zh.md`, `scripts/e2e/README.md`, `scripts/e2e/compat-matrix.ts`, `scripts/e2e/compat-peer.ts`

### #776: fix(plugin): let session/list and session/message run without a workspaceId
- Author: `@sailtrack410` | Branch: `fix/issue-587`
- Touched files: `packages/plugin/src/remote-session-tools.ts`, `packages/plugin/src/remote-tools.ts`, `packages/plugin/tests/remote-session-tools.test.ts`

## Hot-Zone Source Files (80)

- `apps/server/src/gateway.ts` (#856)
- `apps/server/src/server.ts` (#856)
- `apps/server/src/store.ts` (#856)
- `fixtures/pbt-traceability.json` (#862)
- `package.json` (#862)
- `packages/app-core/src/lib/workspace-tree.ts` (#858)
- `packages/app-core/src/screens/bot/conversation-list.tsx` (#958)
- `packages/app-core/src/screens/bot/conversation-overlays.tsx` (#958)
- `packages/app-core/src/screens/bot/conversation-pending-dock.tsx` (#958)
- `packages/app-core/src/screens/bot/conversation-rows.ts` (#958)
- `packages/app-core/src/screens/bot/conversation.tsx` (#958)
- `packages/app-core/src/screens/bot/use-bot-conversation-composer.tsx` (#958)
- `packages/app-core/src/screens/bot/use-bot-conversation-polling.ts` (#958)
- `packages/app-core/src/screens/chat-appearance-screen.tsx` (#957)
- `packages/app-core/src/screens/chat-process.ts` (#958)
- `packages/app-core/src/screens/chat/chat-search.ts` (#858)
- `packages/app-core/src/screens/chat/messages.tsx` (#958)
- `packages/app-core/src/screens/chat/styles.ts` (#957)
- `packages/app-core/src/services/cursor.ts` (#858)
- `packages/app-core/src/services/native-chacha-poly.ts` (#856)
- `packages/app-core/src/state/event-reducer.ts` (#858)
- `packages/app-core/src/state/session-runtime.ts` (#858)
- `packages/app-core/src/ui/code-block.tsx` (#957)
- `packages/app-core/src/ui/components.tsx` (#957)
- `packages/app-core/src/ui/file-card.tsx` (#957)
- `packages/app-core/src/ui/platform-style.ts` (#957)
- `packages/app-core/src/ui/quote-preview.tsx` (#957)
- `packages/app-core/src/ui/review-card.tsx` (#957)
- `packages/client-core/src/acp-client.ts` (#861)
- `packages/client-core/src/chunked-transfer.ts` (#861)
- `packages/client-core/src/codex-client.ts` (#861)
- `packages/client-core/src/harness-alpha-client.ts` (#856)
- `packages/crypto/src/index.ts` (#857)
- `packages/crypto/src/node-chacha-poly.ts` (#857)
- `packages/crypto/src/noise.ts` (#857)
- `packages/p2p/src/rtc-data-channel.ts` (#954)
- `packages/plugin/package.json` (#862)
- `packages/plugin/src/acp/adapters/antigravity-process.ts` (#859)
- `packages/plugin/src/acp/adapters/antigravity/transcript-watcher.ts` (#859)
- `packages/plugin/src/acp/adapters/claude-process.ts` (#859)
- `packages/plugin/src/acp/adapters/history-reader-pool.ts` (#859)
- `packages/plugin/src/acp/adapters/isolated-process.ts` (#859)
- `packages/plugin/src/acp/adapters/opencode-process.ts` (#859)
- `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts` (#859)
- `packages/plugin/src/acp/virtual-harness.ts` (#955)
- `packages/plugin/src/acp/virtual-history.ts` (#955)
- `packages/plugin/src/acp/virtual-prompt-commands.ts` (#955)
- `packages/plugin/src/acp/virtual-rpc-router.ts` (#955)
- `packages/plugin/src/acp/virtual-workspace-sessions.ts` (#955)
- `packages/plugin/src/client/oauth-qr.ts` (#861)
- `packages/plugin/src/client/settings.ts` (#861)
- `packages/plugin/src/client/workspaces.ts` (#861)
- `packages/plugin/src/control-route.ts` (#856)
- `packages/plugin/src/harness-remote-bridge.ts` (#856)
- `packages/plugin/src/host-pairing.ts` (#856)
- `packages/plugin/src/loopback-host.ts` (#856)
- `packages/plugin/src/remote-directory-browser.ts` (#856)
- `packages/plugin/src/remote-file-download.ts` (#856)
- `packages/plugin/src/remote-session-tools.ts` (#776)
- `packages/plugin/src/remote-tools.ts` (#776)
- `packages/plugin/src/server-connection.ts` (#856)
- `packages/plugin/src/server-credentials.ts` (#856)
- `packages/plugin/src/virtual-peer-transfer.ts` (#861)
- `packages/plugin/src/workspace-git.ts` (#859)
- `packages/plugin/src/workspace-path-guard.ts` (#856)
- `packages/plugin/src/workspace-turn-diff.ts` (#859)
- `packages/plugin/src/workspace-upload.ts` (#856)
- `packages/protocol/src/base64.ts` (#857)
- `packages/protocol/src/index.ts` (#857)
- `packages/protocol/src/wire-json.ts` (#857)
- `packages/webrtc/src/adaptive-transport.ts` (#856)
- `packages/webrtc/src/control-lease.ts` (#856)
- `packages/webrtc/src/rtc-chunking.ts` (#857)
- `scripts/check-pbt-traceability.mjs` (#862)
- `scripts/check-repository-contracts.d.mts` (#862)
- `scripts/e2e/compat-matrix.ts` (#854)
- `scripts/e2e/compat-peer.ts` (#854)
- `scripts/formal-verify.mjs` (#862)
- `scripts/pbt.d.mts` (#862)
- `scripts/pbt.mjs` (#862)

## Recent Open Upstream Issues (Top 30)

- #956: [Feature]: RN 活动坞显示 AGY 和 Codex 的结构化待办，重开会话时恢复 AGY、Kimi 清单 [enhancement]
- #949: [Bug]: 移动端（Android / iOS）在使用 Codex 或 ACP 后端时，AI 回复中的图片无法显示 [area: host, area: plugins, area: ui, bug, platform: android, platform: ios]
- #945: [Feature]: 建立移动端 UX 设计规范：DESIGN.md 单一事实源 + token 导出 + 渐进式门禁 [accessibility, area: ui, documentation, enhancement, platform: android, platform: ios]
- #937: Mobile client loops on 'rpc call close': 5s health probe kills a carrier that still delivers, and the relay-downgrade memory never applies on Wi-Fi [area: connection, bug, platform: android, platform: ios]
- #873: [Bug]: ACP 与 AGY (Antigravity) 在移动端 App 使用体验现状问题梳理 [area: host, area: plugins, area: ui, bug, platform: android, platform: ios]
- #871: [Bug]: HarmonyOS PC (HMFS)：凭据锁硬链接被 EPERM 拒绝、私钥 0600 校验无法满足，Remote 无法初始化 [area: host, bug, compatibility]
- #865: [Feature]: @dsh-remote/webrtc这个包能发布出来吗 [area: connection, enhancement]
- #864: [Bug] 崩溃/断电后凭据文件被零填充：atomicWritePrivate 在 rename 前缺少 fsync [area: host, bug]
- #850: [Feature]: 为 remote_* 工具补充模型选择能力（remote_list_models / remote_select_model） [area: host, area: plugins, enhancement]
- #836: [Bug] 仅能经 HTTP 代理出网的 Linux / 容器环境：Host 控制连接（ws）不使用 HTTPS_PROXY，设备永久离线（0.6.9） [area: connection, area: host, bug, compatibility]
- #832: [Bug] 移动端 ask_user_question 卡片：「提交回答」很难点中——待答卡片被挤进 400pt 嵌套滚动区 [area: ui, bug, platform: android, platform: ios]
- #831: bundle-in-use 使已启用 bundle 的更新必然失败：remove 被拒、错误不可操作、无诊断 [area: host, area: plugins, bug, compatibility, status: upstream]
- #830: [Bug]: remote_* 工具无法操作 Codex 工作区：backend=codex 被输入校验拒绝（Invalid input），与 remote_list_workspaces 的返回矛盾 [area: host, area: plugins, bug, compatibility]
- #829: [Bug]: Windows 上 Store（MSIX）安装的 Codex 探测不到，Codex 域一直 CODEX_BINARY_UNAVAILABLE [area: host, area: plugins, bug, compatibility]
- #827: [Bug]: [Android][0.6.9] 拍照返回后提示重新连接，刚拍的照片从输入框丢失（主机侧观测到 7 次 CONNECTION_REPLACED） [area: connection, area: ui, bug, compatibility, platform: android]
- #826: [Bug][v0.6.9] Host↔Server 控制连接心跳精确 3×25s 超时（silentMs 75014~75019），credential_refresh 重试把恢复拖到 196 秒 [area: connection, area: host, bug, performance]
- #812: [Bug]: Windows 局域网(LAN)传输断开后不会自动重连，必须手动点击 [area: connection, area: host, bug, compatibility, status: upstream]
- #789: [Proposal] 评估将 Pi 后端指向 @openma/pi-acp（进程内 SDK、fork/delegation、完整历史回放）——邀请讨论 [area: host, area: plugins, compatibility, enhancement]
- #783: [Feature]: Web 端可配置 Enter 发送 / Shift+Enter 换行，并增加 Enter 换行、Ctrl+Enter 换行等选项 [area: ui, enhancement, platform: web]
- #782: [Feature]: Web 端应显示当前会话运行模式（PTC / 标准等），避免 MCP 上下文占用失控 [area: ui, enhancement, platform: web]
- #781: [Feature]: 是否考虑引入跨端模型借出 / 借用功能（已在我自己的fork上实现） [area: connection, area: host, area: plugins, enhancement]
- #739: [Bug]: 事件序列模型失效 [area: connection, area: host, area: ui, bug, compatibility, platform: android]
- #736: [Bug][Android] 回复中的段落/列表项无法跨块选择，只能一段一段复制（RN 选区绑定单个 Text；电脑端正常） [area: ui, bug, enhancement, platform: android, platform: ios]
- #698: [Bug][Android] 切后台/息屏即断：WebRTC 数据通道被系统冻结，主机侧确认为对端主动关闭（821 次全为 WebRTC data channel closed.） [area: connection, bug, platform: android, status: needs-info]
- #666: [Bug]: DSH Go移动端扫码授权失败 [area: connection, area: host, bug, compatibility, platform: android, status: needs-info]
- #632: [Bug]: P2P 会话存活恰好 300.4 秒后被断开，命中 WEBRTC_LEASE_MS=3e5，connection.lease.ack 续租未生效 [area: connection, area: host, bug]
- #587: [Bug] Host-side session/message & session/list RPC loses target fields → zod error, while session/read with identical target works [area: host, bug]
- #546: [Bug]: HarmonyOS 真机连接必现断开：Host 在 WebRTC selected-path 探测未完成时拒绝回包并掐断整条隧道 [area: connection, bug, platform: harmony]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
