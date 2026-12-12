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
| `.github/scripts` | #682 |
| `.github/workflows` | #772, #682 |
| `.oxlintrc.json` | #682 |
| `apps/android` | #682 |
| `apps/android/bench` | #682 |
| `apps/android/plugins` | #682 |
| `apps/harmony` | #810, #682 |
| `apps/ios` | #682 |
| `apps/ios/ios` | #682 |
| `apps/ios/modules` | #682 |
| `apps/ios/plugins` | #682 |
| `apps/server` | #682 |
| `apps/server/src` | #856, #682 |
| `dsh-plugin.json` | #682 |
| `examples/mock-host` | #682 |
| `fixtures/pbt-traceability.json` | #862 |
| `fixtures/protocol` | #682 |
| `package.json` | #682 |
| `packages/app-core` | #682 |
| `packages/app-core/src/app` | #682 |
| `packages/app-core/src/lib` | #858, #682 |
| `packages/app-core/src/locales` | #682 |
| `packages/app-core/src/screens` | #858, #747, #682 |
| `packages/app-core/src/services` | #858, #856, #747, #682 |
| `packages/app-core/src/state` | #858, #747 |
| `packages/client-core/src` | #861, #856, #770, #747 |
| `packages/crypto/src` | #857 |
| `packages/plugin/src` | #901, #899, #861, #859, #856, #778, #776, #770, #747 |
| `packages/plugin/src/acp` | #859, #747 |
| `packages/plugin/src/client` | #861, #778 |
| `packages/protocol/src` | #857, #747 |
| `packages/webrtc/src` | #857, #856, #770 |
| `scripts/check-pbt-traceability.mjs` | #862 |
| `scripts/check-repository-contracts.d.mts` | #862 |
| `scripts/e2e` | #854 |
| `scripts/formal-verify.mjs` | #862 |
| `scripts/install.sh` | #772 |
| `scripts/pbt.d.mts` | #862 |
| `scripts/pbt.mjs` | #862 |
| `scripts/verify-install-migration.sh` | #772 |

## Active Upstream Open PRs (16)

### #901: fix(compat): 兼容 Harness 1.x 的 workspace 初始化请求
- Author: `@Aa728848` | Branch: `fix/harness-1x-workspace-init`
- Touched files: `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`

### #899: fix(plugin): sanitize client WebRTC diagnostics
- Author: `@luojiyin1987` | Branch: `fix/client-webrtc-diagnostics`
- Touched files: `packages/plugin/src/client-connection.ts`, `packages/plugin/src/client-runtime-contract.ts`, `packages/plugin/tests/client-webrtc-log.test.ts`

### #862: test: 增加 PBT 家族与形式化状态机验证
- Author: `@Aa728848` | Branch: `test/pbt-formal-infra`
- Touched files: `apps/browser/tests/browser.pbt.test.ts`, `apps/harmony/tests/harmony.pbt.test.ts`, `apps/server/tests/server.pbt.test.ts`, `fixtures/pbt-traceability.json`, `packages/app-core/tests/app-core.pbt.test.ts`, `packages/client-core/tests/client-core.pbt.test.ts`, `packages/crypto/tests/crypto.pbt.test.ts`, `packages/plugin/tests/plugin.pbt.test.ts`, `packages/protocol/tests/protocol.pbt.test.ts`, `packages/webrtc/tests/webrtc.pbt.test.ts`, `scripts/check-pbt-traceability.mjs`, `scripts/check-repository-contracts.d.mts`, `scripts/formal-verify.mjs`, `scripts/pbt.d.mts`, `scripts/pbt.mjs`, _(+1 more)_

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

### #810: fix(harmony): inline host-local images, background notifications, in-app file links
- Author: `@chengxuyuanXie` | Branch: `fix/harmony-inline-images-notifications`
- Touched files: `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets`, `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`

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

### #747: fix(acp): 补齐 ACP 事件序列与历史水位线模型，修复长会话重放重复、运行态卡死与滚动下拽
- Author: `@vccddd` | Branch: `agent/issue-739-bug`
- Touched files: `docs/protocol.md`, `packages/app-core/src/screens/chat/use-chat-scroll.ts`, `packages/app-core/src/services/cursor.ts`, `packages/app-core/src/state/acp-backend-helpers.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-event-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/tests/cursor-frame.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/app-core/tests/use-chat-scroll-tail.test.ts`, `packages/client-core/src/acp-client.ts`, `packages/client-core/tests/acp-client.test.ts`, `packages/plugin/src/acp/gateway.ts`, _(+11 more)_

### #682: fix(plugin): 隔离普通 Node Host 原生 WebRTC 到子进程并在崩溃时回退 werift
- Author: `@vccddd` | Branch: `agent/issue-594-bug-musl-aarch64-wrtc-peerconnection`
- Touched files: `.github/release-notes.md`, `.github/scripts/haru_e2e.py`, `.github/workflows/ci.yml`, `.github/workflows/harmony-hap.yml`, `.github/workflows/harmony-runner-window.yml`, `.github/workflows/haru-e2e.yml`, `.github/workflows/release.yml`, `.github/workflows/repository-contracts.yml`, `.oxlintrc.json`, `AGENTS.md`, `CONTRIBUTING.md`, `CONTRIBUTING.zh.md`, `README.ja.md`, `README.md`, `README.zh.md`, _(+270 more)_

## Hot-Zone Source Files (311)

- `.github/scripts/haru_e2e.py` (#682)
- `.github/workflows/ci.yml` (#772, #682)
- `.github/workflows/harmony-hap.yml` (#682)
- `.github/workflows/harmony-runner-window.yml` (#682)
- `.github/workflows/haru-e2e.yml` (#682)
- `.github/workflows/release.yml` (#682)
- `.github/workflows/repository-contracts.yml` (#682)
- `.oxlintrc.json` (#682)
- `apps/android/app.json` (#682)
- `apps/android/bench/index.tsx` (#682)
- `apps/android/package.json` (#682)
- `apps/android/plugins/remote-foreground-service/RemoteForegroundServicePackage.kt` (#682)
- `apps/android/plugins/remote-foreground-service/RemoteShareIntentModule.kt` (#682)
- `apps/android/plugins/remote-notification-strings.cjs` (#682)
- `apps/android/plugins/with-remote-foreground-service.js` (#682)
- `apps/harmony/.gitignore` (#682)
- `apps/harmony/AppScope/app.json5` (#682)
- `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets` (#810)
- `apps/harmony/entry/src/main/ets/net/HarnessClient.ets` (#810, #682)
- `apps/harmony/entry/src/main/ets/net/RelayTransport.ets` (#682)
- `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets` (#682)
- `apps/harmony/entry/src/main/ets/net/ServerApi.ets` (#682)
- `apps/harmony/entry/src/main/ets/net/TransportPreference.ets` (#682)
- `apps/harmony/entry/src/main/ets/net/WebRtcFallbackBudget.ets` (#682)
- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#810, #682)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#810, #682)
- `apps/harmony/entry/src/main/ets/services/ConnectAttemptGuard.ets` (#682)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#810, #682)
- `apps/harmony/entry/src/main/ets/services/RtcBridge.ets` (#682)
- `apps/harmony/entry/src/main/ets/services/SecureStore.ets` (#682)
- `apps/harmony/entry/src/main/resources/rawfile/webrtc-bridge.html` (#682)
- `apps/harmony/entry/src/ohosTest/ets/testrunner/OpenHarmonyTestRunner.ets` (#682)
- `apps/harmony/entry/src/ohosTest/module.json5` (#682)
- `apps/harmony/scripts/run-ohos-test.sh` (#682)
- `apps/ios/app.json` (#682)
- `apps/ios/ios/DSHRemote.xcodeproj/project.pbxproj` (#682)
- `apps/ios/ios/DSHRemote/Info.plist` (#682)
- `apps/ios/modules/remote-native/apple/HostAttentionAttributes.swift` (#682)
- `apps/ios/modules/remote-native/apple/RemoteHeifModule.swift` (#682)
- `apps/ios/modules/remote-native/apple/RemoteLiveActivityModule.swift` (#682)
- `apps/ios/modules/remote-native/expo-module.config.json` (#682)
- `apps/ios/package.json` (#682)
- `apps/ios/plugins/attention-widget/HostAttentionWidget.swift` (#682)
- `apps/ios/plugins/with-attention-widget.js` (#682)
- `apps/server/compose.yaml` (#682)
- `apps/server/src/config.ts` (#682)
- `apps/server/src/gateway.ts` (#856, #682)
- `apps/server/src/main.ts` (#682)
- `apps/server/src/server.ts` (#856, #682)
- `apps/server/src/store.ts` (#856, #682)
- `dsh-plugin.json` (#682)
- `examples/mock-host/index.ts` (#682)
- `examples/mock-host/package.json` (#682)
- `examples/mock-host/smoke-client.ts` (#682)
- `examples/mock-host/tsconfig.check.json` (#682)
- `examples/mock-host/tsconfig.json` (#682)
- `fixtures/pbt-traceability.json` (#862)
- `fixtures/protocol/v1/control/model-share.json` (#682)
- `fixtures/protocol/v1/manifest.json` (#682)
- `fixtures/protocol/v1/negotiation/capabilities.json` (#682)
- `fixtures/protocol/v1/negotiation/secure-message-limit.json` (#682)
- `fixtures/protocol/v1/negotiation/transport-upgrade-rpc.json` (#682)
- `fixtures/protocol/v1/workspace/binary-headers.json` (#682)
- `fixtures/protocol/v1/workspace/binary-read.json` (#682)
- `package.json` (#682)
- `packages/app-core/App.tsx` (#682)
- `packages/app-core/assets/fonts/jetbrains-mono/OFL.txt` (#682)
- `packages/app-core/package.json` (#682)
- `packages/app-core/scripts/build-pdf.mjs` (#682)
- `packages/app-core/scripts/pdf-viewer.js` (#682)
- `packages/app-core/scripts/pdf-viewport-math.d.ts` (#682)
- `packages/app-core/scripts/pdf-viewport-math.js` (#682)
- `packages/app-core/src/app/root-overlays.tsx` (#682)
- `packages/app-core/src/app/route-layer.tsx` (#682)
- `packages/app-core/src/app/route-screen-renderer.tsx` (#682)
- `packages/app-core/src/app/use-app-lifecycle.ts` (#682)
- `packages/app-core/src/app/use-deep-links-and-share.ts` (#682)
- `packages/app-core/src/app/use-hardware-back.ts` (#682)
- `packages/app-core/src/app/use-navigation-stack.ts` (#682)
- `packages/app-core/src/app/use-session-routing.ts` (#682)
- `packages/app-core/src/lib/device-display.ts` (#682)
- `packages/app-core/src/lib/navigation.ts` (#682)
- `packages/app-core/src/lib/session-usage.ts` (#682)
- `packages/app-core/src/lib/unified-diff.ts` (#682)
- `packages/app-core/src/lib/workspace-key.ts` (#682)
- `packages/app-core/src/lib/workspace-sessions.ts` (#682)
- `packages/app-core/src/lib/workspace-tree.ts` (#858, #682)
- `packages/app-core/src/locales/de-DE.ts` (#682)
- `packages/app-core/src/locales/en-US.ts` (#682)
- `packages/app-core/src/locales/es-ES.ts` (#682)
- `packages/app-core/src/locales/fr-FR.ts` (#682)
- `packages/app-core/src/locales/ja-JP.ts` (#682)
- `packages/app-core/src/locales/ru-RU.ts` (#682)
- `packages/app-core/src/locales/uk-UA.ts` (#682)
- `packages/app-core/src/locales/zh-CN.ts` (#682)
- `packages/app-core/src/locales/zh-TW.ts` (#682)
- `packages/app-core/src/screens/about-screen.tsx` (#682)
- `packages/app-core/src/screens/attention-inbox-sheet.tsx` (#682)
- `packages/app-core/src/screens/attention-inbox/attention-host-bridge-card.tsx` (#682)
- `packages/app-core/src/screens/attention-inbox/attention-inbox-dropdowns.tsx` (#682)
- `packages/app-core/src/screens/attention-inbox/attention-inbox-pill.tsx` (#682)
- `packages/app-core/src/screens/attention-inbox/attention-inbox-sections.tsx` (#682)
- `packages/app-core/src/screens/attention-inbox/model.ts` (#682)
- `packages/app-core/src/screens/attention-inbox/styles.ts` (#682)
- `packages/app-core/src/screens/attention-inbox/theme.ts` (#682)
- `packages/app-core/src/screens/attention-inbox/use-attention-inbox-state.ts` (#682)
- `packages/app-core/src/screens/automation-tasks-modal.tsx` (#682)
- `packages/app-core/src/screens/automation/model.ts` (#682)
- `packages/app-core/src/screens/automation/styles.ts` (#682)
- `packages/app-core/src/screens/automation/task-detail-view.tsx` (#682)
- `packages/app-core/src/screens/automation/task-form-view.tsx` (#682)
- `packages/app-core/src/screens/automation/task-list-view.tsx` (#682)
- `packages/app-core/src/screens/automation/use-automation-form.ts` (#682)
- `packages/app-core/src/screens/bot-mode-screen.tsx` (#682)
- `packages/app-core/src/screens/bot-sidebar-section.tsx` (#682)
- `packages/app-core/src/screens/bot/browser-grants-section.tsx` (#682)
- `packages/app-core/src/screens/bot/browser-pane.tsx` (#682)
- `packages/app-core/src/screens/bot/controls.tsx` (#682)
- `packages/app-core/src/screens/bot/conversation.tsx` (#682)
- `packages/app-core/src/screens/bot/ds-bot-settings-screen.tsx` (#682)
- `packages/app-core/src/screens/bot/ds-bot-settings-styles.ts` (#682)
- `packages/app-core/src/screens/bot/ds-bot-settings-subpages.tsx` (#682)
- `packages/app-core/src/screens/bot/editor.tsx` (#682)
- `packages/app-core/src/screens/bot/folder-picker-modal.tsx` (#682)
- `packages/app-core/src/screens/bot/interactive-cards.tsx` (#682)
- `packages/app-core/src/screens/bot/memory-panel.tsx` (#682)
- `packages/app-core/src/screens/bot/panel-styles.ts` (#682)
- `packages/app-core/src/screens/bot/panel-utils.ts` (#682)
- `packages/app-core/src/screens/bot/popover-menu.tsx` (#682)
- `packages/app-core/src/screens/bot/profile-data.ts` (#682)
- `packages/app-core/src/screens/bot/profile-page.tsx` (#682)
- `packages/app-core/src/screens/bot/profile-sections.tsx` (#682)
- `packages/app-core/src/screens/bot/profile-subpages.tsx` (#682)
- `packages/app-core/src/screens/bot/reference-chat-modal.tsx` (#682)
- `packages/app-core/src/screens/bot/reply-view.tsx` (#682)
- `packages/app-core/src/screens/bot/schedules-panel.tsx` (#682)
- `packages/app-core/src/screens/bot/shared-panels.tsx` (#682)
- `packages/app-core/src/screens/bot/side-chat-panel.tsx` (#682)
- `packages/app-core/src/screens/bot/styles.ts` (#682)
- `packages/app-core/src/screens/bot/task-bar.tsx` (#682)
- `packages/app-core/src/screens/bot/use-bot-profile-controller.ts` (#682)
- `packages/app-core/src/screens/bot/view-card.tsx` (#682)
- `packages/app-core/src/screens/bot/view-chart.tsx` (#682)
- `packages/app-core/src/screens/chat-appearance-screen.tsx` (#682)
- `packages/app-core/src/screens/chat-files.ts` (#682)
- `packages/app-core/src/screens/chat-process.ts` (#682)
- `packages/app-core/src/screens/chat-screen.tsx` (#682)
- `packages/app-core/src/screens/chat-trajectory.tsx` (#682)
- `packages/app-core/src/screens/chat/activity-card-shared.tsx` (#682)
- `packages/app-core/src/screens/chat/agents.tsx` (#682)
- `packages/app-core/src/screens/chat/background-jobs-card.tsx` (#682)
- `packages/app-core/src/screens/chat/chat-search.ts` (#858)
- `packages/app-core/src/screens/chat/composer-gate.ts` (#682)
- `packages/app-core/src/screens/chat/composer.tsx` (#682)
- `packages/app-core/src/screens/chat/expanded-composer.tsx` (#682)
- `packages/app-core/src/screens/chat/handoff-badge.tsx` (#682)
- `packages/app-core/src/screens/chat/handoff-modal.tsx` (#682)
- `packages/app-core/src/screens/chat/header-menu-popover.tsx` (#682)
- `packages/app-core/src/screens/chat/messages.tsx` (#682)
- `packages/app-core/src/screens/chat/pickers.tsx` (#682)
- `packages/app-core/src/screens/chat/session-activity.tsx` (#682)
- `packages/app-core/src/screens/chat/session-info.tsx` (#682)
- `packages/app-core/src/screens/chat/styles.ts` (#682)
- `packages/app-core/src/screens/chat/task-progress-checklist.tsx` (#682)
- `packages/app-core/src/screens/chat/use-chat-attachments.ts` (#682)
- `packages/app-core/src/screens/chat/use-chat-mentions.ts` (#682)
- `packages/app-core/src/screens/chat/use-chat-scroll.ts` (#747, #682)
- `packages/app-core/src/screens/connection-hero.tsx` (#682)
- `packages/app-core/src/screens/device-screens.tsx` (#682)
- `packages/app-core/src/screens/diagnostics-screen.tsx` (#682)
- `packages/app-core/src/screens/dsh-web-screen.tsx` (#682)
- `packages/app-core/src/screens/home-actions-menu.tsx` (#682)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-chrome.tsx` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-modals.tsx` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/drawer-sections.ts` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/harness-picker-modal.tsx` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/rename-session-modal.tsx` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-drag-reorder.ts` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-overlay-motion.ts` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-overlays.ts` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-preferences.ts` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/use-drawer-store.ts` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/view-config-popover.tsx` (#682)
- `packages/app-core/src/screens/host-sessions-drawer/workspace-section-chrome.tsx` (#682)
- `packages/app-core/src/screens/host-switcher-sheet.tsx` (#682)
- `packages/app-core/src/screens/intelligent-ui-card.tsx` (#682)
- `packages/app-core/src/screens/message-actions.tsx` (#682)
- `packages/app-core/src/screens/pdf-preview.tsx` (#682)
- `packages/app-core/src/screens/plugins-modal.tsx` (#682)
- `packages/app-core/src/screens/remote-hosts-screen.tsx` (#682)
- `packages/app-core/src/screens/session-context-menu-modal.tsx` (#682)
- `packages/app-core/src/screens/session-tools-error.ts` (#682)
- `packages/app-core/src/screens/settings-screen.tsx` (#682)
- `packages/app-core/src/screens/setup-screens.tsx` (#682)
- `packages/app-core/src/screens/terminal-panel.tsx` (#682)
- `packages/app-core/src/screens/workspace-changes-panel.tsx` (#682)
- `packages/app-core/src/screens/workspace-changes/changes-controls-bar.tsx` (#682)
- `packages/app-core/src/screens/workspace-changes/changes-diff-viewer.tsx` (#682)
- `packages/app-core/src/screens/workspace-changes/changes-drawer-shell.tsx` (#682)
- `packages/app-core/src/screens/workspace-changes/changes-drawers.tsx` (#682)
- `packages/app-core/src/screens/workspace-changes/changes-file-list.tsx` (#682)
- `packages/app-core/src/screens/workspace-changes/changes-floating-bars.tsx` (#682)
- `packages/app-core/src/screens/workspace-changes/model.ts` (#682)
- `packages/app-core/src/screens/workspace-changes/styles.ts` (#682)
- `packages/app-core/src/screens/workspace-changes/use-changes-review-state.ts` (#682)
- `packages/app-core/src/screens/workspace-changes/use-workspace-git-data.ts` (#682)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#682)
- `packages/app-core/src/screens/workspace-files-panel.tsx` (#682)
- `packages/app-core/src/screens/workspace-modals.tsx` (#682)
- `packages/app-core/src/services/acp-models.ts` (#682)
- `packages/app-core/src/services/android-camera-result.ts` (#682)
- `packages/app-core/src/services/app-update.ts` (#682)
- `packages/app-core/src/services/attachment-cache.ts` (#682)
- `packages/app-core/src/services/bot-catalog.ts` (#682)
- `packages/app-core/src/services/browse-memory.ts` (#682)
- `packages/app-core/src/services/browse-tracking.ts` (#682)
- `packages/app-core/src/services/chat-image-loader.ts` (#682)
- `packages/app-core/src/services/chat-image-save.ts` (#682)
- `packages/app-core/src/services/codex.ts` (#682)
- `packages/app-core/src/services/connection-log.ts` (#682)
- `packages/app-core/src/services/connection.ts` (#682)
- `packages/app-core/src/services/cursor.ts` (#858, #747, #682)
- `packages/app-core/src/services/image-preview-metadata.ts` (#682)
- `packages/app-core/src/services/inbound-share-apply.ts` (#682)
- `packages/app-core/src/services/inbound-share.ts` (#682)
- `packages/app-core/src/services/live-surface.ts` (#682)
- `packages/app-core/src/services/membership.ts` (#682)
- `packages/app-core/src/services/native-chacha-poly.ts` (#856, #682)
- `packages/app-core/src/services/native-heif.ios.ts` (#682)
- `packages/app-core/src/services/native-heif.ts` (#682)
- `packages/app-core/src/services/remote-runtime.ts` (#682)
- `packages/app-core/src/services/secure-transport.ts` (#682)
- `packages/app-core/src/services/share-intent.ts` (#682)
- `packages/app-core/src/services/storage.ts` (#682)
- `packages/app-core/src/services/utf8.ts` (#682)
- `packages/app-core/src/state/acp-backend-helpers.ts` (#747)
- `packages/app-core/src/state/connection-actions.ts` (#747)
- `packages/app-core/src/state/event-reducer.ts` (#858)
- `packages/app-core/src/state/session-actions.ts` (#747)
- `packages/app-core/src/state/session-event-actions.ts` (#747)
- `packages/app-core/src/state/session-runtime.ts` (#858, #747)
- `packages/app-core/src/state/store-state.ts` (#747)
- `packages/client-core/src/acp-client.ts` (#861, #747)
- `packages/client-core/src/chunked-transfer.ts` (#861)
- `packages/client-core/src/codex-client.ts` (#861)
- `packages/client-core/src/harness-alpha-client.ts` (#856, #770)
- `packages/crypto/src/index.ts` (#857)
- `packages/crypto/src/node-chacha-poly.ts` (#857)
- `packages/crypto/src/noise.ts` (#857)
- `packages/plugin/src/acp/adapters/antigravity-process.ts` (#859)
- `packages/plugin/src/acp/adapters/antigravity/transcript-watcher.ts` (#859)
- `packages/plugin/src/acp/adapters/claude-process.ts` (#859)
- `packages/plugin/src/acp/adapters/history-reader-pool.ts` (#859)
- `packages/plugin/src/acp/adapters/isolated-process.ts` (#859)
- `packages/plugin/src/acp/adapters/opencode-process.ts` (#859)
- `packages/plugin/src/acp/adapters/stdio-jsonrpc.ts` (#859)
- `packages/plugin/src/acp/gateway.ts` (#747)
- `packages/plugin/src/acp/history-events.ts` (#747)
- `packages/plugin/src/acp/peer-bridge.ts` (#747)
- `packages/plugin/src/acp/virtual-contract.ts` (#747)
- `packages/plugin/src/acp/virtual-live.ts` (#747)
- `packages/plugin/src/client-capabilities.ts` (#747)
- `packages/plugin/src/client-connection.ts` (#899)
- `packages/plugin/src/client-runtime-contract.ts` (#899, #747)
- `packages/plugin/src/client-runtime.ts` (#747)
- `packages/plugin/src/client.ts` (#778)
- `packages/plugin/src/client/control-channel.ts` (#778)
- `packages/plugin/src/client/oauth-qr.ts` (#861)
- `packages/plugin/src/client/settings.ts` (#861)
- `packages/plugin/src/client/workspaces.ts` (#861)
- `packages/plugin/src/control-route.ts` (#856, #778)
- `packages/plugin/src/harness-remote-bridge.ts` (#901, #856, #770)
- `packages/plugin/src/host-pairing.ts` (#856)
- `packages/plugin/src/index.ts` (#778)
- `packages/plugin/src/loopback-host.ts` (#856)
- `packages/plugin/src/remote-directory-browser.ts` (#856)
- `packages/plugin/src/remote-file-download.ts` (#856)
- `packages/plugin/src/remote-session-tools.ts` (#776)
- `packages/plugin/src/remote-tools.ts` (#776)
- `packages/plugin/src/server-connection.ts` (#856, #770)
- `packages/plugin/src/server-credentials.ts` (#856)
- `packages/plugin/src/service.ts` (#770, #747)
- `packages/plugin/src/session-list-cache.ts` (#770)
- `packages/plugin/src/virtual-peer-transfer.ts` (#861)
- `packages/plugin/src/workspace-git.ts` (#859)
- `packages/plugin/src/workspace-path-guard.ts` (#856)
- `packages/plugin/src/workspace-turn-diff.ts` (#859)
- `packages/plugin/src/workspace-upload.ts` (#856)
- `packages/protocol/src/base64.ts` (#857)
- `packages/protocol/src/index.ts` (#857, #747)
- `packages/protocol/src/wire-json.ts` (#857)
- `packages/webrtc/src/adaptive-transport.ts` (#856)
- `packages/webrtc/src/control-lease.ts` (#856)
- `packages/webrtc/src/index.ts` (#770)
- `packages/webrtc/src/rtc-chunking.ts` (#857)
- `packages/webrtc/src/serial-send.ts` (#770)
- `packages/webrtc/src/websocket-backpressure.ts` (#770)
- `scripts/check-pbt-traceability.mjs` (#862)
- `scripts/check-repository-contracts.d.mts` (#862)
- `scripts/e2e/compat-matrix.ts` (#854)
- `scripts/e2e/compat-peer.ts` (#854)
- `scripts/formal-verify.mjs` (#862)
- `scripts/install.sh` (#772)
- `scripts/pbt.d.mts` (#862)
- `scripts/pbt.mjs` (#862)
- `scripts/verify-install-migration.sh` (#772)

## Recent Open Upstream Issues (Top 30)

- #919: [Bug][iOS] Host 返回的文件无法在 App 内打开：图片无法保存到相册，其他文件无法分享或存入「文件」App [area: ui, bug, platform: ios]
- #873: [Bug]: ACP 与 AGY (Antigravity) 在移动端 App 使用体验现状问题梳理 [area: host, area: plugins, area: ui, bug, platform: android, platform: ios]
- #872: [Bug] PeerConnection 关闭后 WebRTC 线程不释放：Linux 下线程数随重连单调增长，需定期重启 Host [area: connection, area: host, bug, compatibility, performance, status: upstream]
- #871: [Bug]: HarmonyOS PC (HMFS)：凭据锁硬链接被 EPERM 拒绝、私钥 0600 校验无法满足，Remote 无法初始化 [area: host, bug, compatibility]
- #865: [Feature]: @dsh-remote/webrtc这个包能发布出来吗 [area: connection, enhancement]
- #864: [Bug] 崩溃/断电后凭据文件被零填充：atomicWritePrivate 在 rename 前缺少 fsync [area: host, bug]
- #853: [Bug]: UI issue in long chat [area: ui, bug, platform: android]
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
- #769: [Feature]: 远程通信与 Relay 传输系统性优化建议（会话分页增量、优先级队列、二进制压缩协议与多网卡直连治理） [area: connection, area: host, area: server, compatibility, enhancement, performance, platform: android, platform: ios, platform: web]
- #766: [Bug]: 会话数较多（~1290条）时，Relay 建连并发 4 次全量 session/list 触发背压/断流，导致 Relay 始终无法发送消息（LAN 正常） [area: connection, area: host, area: server, bug, compatibility, performance, platform: android]
- #739: [Bug]: 事件序列模型失效 [area: connection, area: host, area: ui, bug, compatibility, platform: android]
- #736: [Bug][Android] 回复中的段落/列表项无法跨块选择，只能一段一段复制（RN 选区绑定单个 Text；电脑端正常） [area: ui, bug, enhancement, platform: android, platform: ios]
- #698: [Bug][Android] 切后台/息屏即断：WebRTC 数据通道被系统冻结，主机侧确认为对端主动关闭（821 次全为 WebRTC data channel closed.） [area: connection, bug, platform: android, status: needs-info]
- #666: [Bug]: DSH Go移动端扫码授权失败 [area: connection, area: host, bug, compatibility, platform: android, status: needs-info]
- #594: [Bug] musl/aarch64 上原生 wrtc 建 PeerConnection 段错误，直接把 Host 进程带走（0.6.7） [area: connection, area: host, bug, compatibility, status: upstream]
- #587: [Bug] Host-side session/message & session/list RPC loses target fields → zod error, while session/read with identical target works [area: host, bug]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
