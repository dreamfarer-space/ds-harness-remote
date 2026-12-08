# Upstream In-Flight Work (Do-Not-Overlap Registry)

> Auto-generated fork-only registry from `liguobao/ds-harness-remote` by `.github/workflows/sync-upstream-in-flight.yml`.
> **Do NOT submit `.stitch/` or `.github/workflows/sync-upstream-in-flight.yml` upstream.**

## Instructions for Stitch Loop & Automated Agents

1. **Read this file before selecting any optimization, bugfix, or refactor target.**
2. **Skip any topic that overlaps with an Active Upstream Open PR below**, even if the issue still exists on `main`.
3. **Avoid editing files listed under Hot-Zone Files** unless the change is strictly orthogonal and addresses a distinct root cause.
4. **Prefer under-served modules** not currently claimed in the Hot-Zone Directories table.
5. When promoting a change upstream, always branch from clean upstream `main` (never include `.stitch/`).

## Hot-Zone Directories (Currently Claimed by Open Upstream PRs)

| Directory / Area | Open Upstream PRs |
| --- | --- |
| `.github/workflows` | #772, #757, #756 |
| `apps/android` | #756 |
| `apps/android/plugins` | #756 |
| `apps/harmony` | #810, #806, #804, #779, #756 |
| `fixtures/protocol` | #788 |
| `packages/app-core/src/lib` | #779, #756 |
| `packages/app-core/src/locales` | #794, #740 |
| `packages/app-core/src/screens` | #794, #779, #757, #756, #747, #740 |
| `packages/app-core/src/services` | #794, #773, #757, #747, #740 |
| `packages/app-core/src/state` | #779, #773, #747, #740 |
| `packages/app-core/src/ui` | #740 |
| `packages/client-core/src` | #779, #770, #747, #740 |
| `packages/plugin/src` | #823, #822, #821, #788, #779, #778, #776, #770, #747, #740, #682 |
| `packages/plugin/src/acp` | #821, #747, #740 |
| `packages/plugin/src/client` | #788, #778, #740 |
| `packages/plugin/src/codex` | #821, #740 |
| `packages/plugin/src/model-share` | #788 |
| `packages/protocol/src` | #788, #779, #747, #740 |
| `packages/webrtc` | #757 |
| `packages/webrtc/src` | #823, #770 |
| `scripts/check-repository-contracts.mjs` | #821, #788 |
| `scripts/install.sh` | #772 |
| `scripts/verify-dsh-plugin.mjs` | #757 |
| `scripts/verify-install-migration.sh` | #772 |

## Active Upstream Open PRs (19)

### #823: fix(webrtc): harden ControlLease renewal window and DataChannel open edge cases
- Author: `@dreamfarer-space` | Branch: `fix/webrtc-lease-and-datachannel-open`
- Touched files: `packages/plugin/src/server-connection.ts`, `packages/webrtc/src/control-lease.ts`, `packages/webrtc/src/rtc-data-channel.ts`, `packages/webrtc/tests/control-lease.test.ts`, `packages/webrtc/tests/rtc-data-channel.test.ts`

### #822: feat(plugin): 在设置页展示 Remote Tools 工具数量与字符开销
- Author: `@vccddd` | Draft: yes | Branch: `agent/issue-819-remotetools-14-15`
- Touched files: `packages/plugin/src/client-locale.ts`

### #821: perf(plugin): 异步化 Codex/ACP 启动探测并增加跨重启负向缓存
- Author: `@vccddd` | Draft: yes | Branch: `agent/issue-818-codex-acp-host-60s-codex-start`
- Touched files: `packages/plugin/src/acp/adapters/antigravity-process.ts`, `packages/plugin/src/acp/adapters/cursor-process.ts`, `packages/plugin/src/acp/adapters/opencode-process.ts`, `packages/plugin/src/acp/backend-installer.ts`, `packages/plugin/src/acp/backend-probe-cache.ts`, `packages/plugin/src/acp/gateway.ts`, `packages/plugin/src/acp/windows-spawn.ts`, `packages/plugin/src/codex/app-server.ts`, `packages/plugin/src/codex/domain.ts`, `packages/plugin/src/control-runtime.ts`, `packages/plugin/src/service.ts`, `packages/plugin/tests/acp-gateway.test.ts`, `packages/plugin/tests/acp-windows-spawn.test.ts`, `packages/plugin/tests/codex-domain.test.ts`, `packages/plugin/tests/multi-client-runtime.test.ts`, _(+1 more)_

### #810: fix(harmony): inline host-local images, background notifications, in-app file links
- Author: `@chengxuyuanXie` | Branch: `fix/harmony-inline-images-notifications`
- Touched files: `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets`, `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`

### #806: feat(harmony): 设置里新增连接方式（自动 / TURN 优先 / 仅服务器中继）
- Author: `@DaveBoy` | Branch: `main`
- Touched files: `apps/harmony/.gitignore`, `apps/harmony/CHANGELOG.md`, `apps/harmony/entry/src/main/ets/net/RelayTransport.ets`, `apps/harmony/entry/src/main/ets/net/TransportPreference.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/ConnectAttemptGuard.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`, `apps/harmony/entry/src/main/ets/services/RtcBridge.ets`, `apps/harmony/entry/src/main/ets/services/SecureStore.ets`, `apps/harmony/entry/src/main/resources/rawfile/webrtc-bridge.html`, `apps/harmony/tests/connect-attempt.test.ts`, `apps/harmony/tests/dsh-web-grant.test.ts`, `apps/harmony/tests/secure-store.test.ts`, `apps/harmony/tests/secure-transport-upgrade.test.ts`, _(+3 more)_

### #804: fix(harmony): 按服务端下发的 webrtcFallbackTimeoutMs 决定直连等待，无 TURN 时 3s 回落中继
- Author: `@gongfpp` | Branch: `fix/harmony-webrtc-fallback-budget`
- Touched files: `apps/harmony/entry/src/main/ets/net/RelayTransport.ets`, `apps/harmony/entry/src/main/ets/net/WebRtcFallbackBudget.ets`, `apps/harmony/tests/webrtc-fallback-budget.test.ts`

### #794: fix: App 端 UI 适配 DS-Bot 0.4.5+/0.4.6：busy 排队/插话、委派状态与等待时间戳
- Author: `@sailtrack410` | Branch: `fix/issue-791`
- Touched files: `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/bot/conversation.tsx`, `packages/app-core/src/screens/bot/styles.ts`, `packages/app-core/src/screens/chat/messages.tsx`, `packages/app-core/src/services/bot-catalog.ts`, `packages/app-core/tests/bot-catalog.test.ts`

### #788: feat: 支持在 Remote 设备之间共享模型
- Author: `@musdrop` | Branch: `feature/model-sharing`
- Touched files: `docs/README.md`, `docs/model-sharing.md`, `docs/protocol.md`, `fixtures/protocol/v1/control/model-share.json`, `fixtures/protocol/v1/manifest.json`, `packages/plugin/src/cli.ts`, `packages/plugin/src/client-capabilities.ts`, `packages/plugin/src/client-connection.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client/model-sharing.ts`, `packages/plugin/src/client/settings.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/config.ts`, `packages/plugin/src/control-runtime.ts`, _(+36 more)_

### #779: fix(plugin): 默认过滤 DSH harness session/list 已归档会话并支持按需拉取
- Author: `@vccddd` | Branch: `agent/issue-768-bug-dsh-harness-session-list-archive`
- Touched files: `apps/harmony/entry/src/main/ets/net/HarnessClient.ets`, `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `docs/protocol.md`, `packages/app-core/src/lib/workspace-sessions.ts`, `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/src/state/store.ts`, `packages/app-core/src/state/workspace-actions.ts`, `packages/app-core/tests/error-banner.test.ts`, `packages/app-core/tests/fast-browse.test.ts`, `packages/client-core/src/harness-alpha-client.ts`, _(+12 more)_

### #778: fix(plugin): fall back to the RPC carrier when the control route is rejected
- Author: `@sailtrack410` | Branch: `fix/issue-481`
- Touched files: `packages/plugin/src/client.ts`, `packages/plugin/src/client/control-channel.ts`, `packages/plugin/src/control-route.ts`, `packages/plugin/src/index.ts`, `packages/plugin/tests/client-control-fallback.test.ts`, `packages/plugin/tests/control-channel.test.ts`, `packages/plugin/tests/control-runtime.test.ts`, `packages/plugin/tests/plugin-lifecycle.test.ts`

### #776: fix(plugin): let session/list and session/message run without a workspaceId
- Author: `@sailtrack410` | Branch: `fix/issue-587`
- Touched files: `packages/plugin/src/remote-session-tools.ts`, `packages/plugin/src/remote-tools.ts`, `packages/plugin/tests/remote-session-tools.test.ts`

### #773: fix(app-core): shorten the health probe when an Android suspend is detected
- Author: `@sailtrack410` | Branch: `fix/issue-698`
- Touched files: `packages/app-core/src/services/connection.ts`, `packages/app-core/src/services/remote-runtime.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/tests/connection.test.ts`, `packages/app-core/tests/session-recovery.test.ts`

### #772: fix: install the pnpm DSH uses so the profile store matches
- Author: `@sailtrack410` | Branch: `fix/installer-pnpm-12`
- Touched files: `.github/workflows/ci.yml`, `docs/installation.md`, `docs/installation.zh.md`, `scripts/install.sh`, `scripts/verify-install-migration.sh`

### #770: fix(plugin): 修复多会话下 Relay 建连并发 session/list 触发背压断连
- Author: `@vccddd` | Branch: `agent/issue-766-bug-1290-relay-4-session-list-relay-`
- Touched files: `packages/client-core/src/harness-alpha-client.ts`, `packages/client-core/tests/client-core.test.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/service.ts`, `packages/plugin/src/session-list-cache.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/plugin/tests/session-list-cache.test.ts`, `packages/webrtc/src/index.ts`, `packages/webrtc/src/serial-send.ts`, `packages/webrtc/src/websocket-backpressure.ts`, `packages/webrtc/tests/serial-send.test.ts`

### #757: test: 补充缺失的 CI 打包门禁与跨包测试清理
- Author: `@dreamfarer-space` | Branch: `cindy/curious-mirzakhani`
- Touched files: `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `CONTRIBUTING.md`, `CONTRIBUTING.zh.md`, `packages/app-core/src/screens/bot/conversation.tsx`, `packages/app-core/src/services/bot-catalog.ts`, `packages/app-core/tests/bot-intelligent-ui.test.ts`, `packages/app-core/tests/bulk-bench-codec.test.ts`, `packages/app-core/tests/chat-images-preview.test.ts`, `packages/app-core/tests/native-chacha-poly.test.ts`, `packages/app-core/tests/prompt-actions-acp.test.ts`, `packages/app-core/tests/remote-hosts-visibility.test.ts`, `packages/app-core/tests/secure-transport.test.ts`, `packages/app-core/tests/session-instant-open.test.ts`, `packages/app-core/tests/transport-upgrade-android.test.ts`, _(+18 more)_

### #756: test: 清理无效与重复测试并补齐 Android/HarmonyOS CI 校验入口
- Author: `@vccddd` | Branch: `agent/issue-752-bug-ci`
- Touched files: `.github/workflows/harmony-hap.yml`, `CONTRIBUTING.md`, `CONTRIBUTING.zh.md`, `apps/android/package.json`, `apps/android/plugins/remote-notification-strings.cjs`, `apps/android/tests/live-task-notification-locales.test.ts`, `apps/harmony/entry/src/ohosTest/ets/testrunner/OpenHarmonyTestRunner.ets`, `apps/harmony/entry/src/ohosTest/module.json5`, `apps/harmony/scripts/run-ohos-test.sh`, `apps/harmony/tests/run-ohos-test.test.ts`, `docs/TODO.md`, `docs/harmony-client.md`, `packages/app-core/src/lib/gated-store.ts`, `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/tests/navigation.test.ts`

### #747: fix(acp): 补齐 ACP 事件序列与历史水位线模型，修复长会话重放重复、运行态卡死与滚动下拽
- Author: `@vccddd` | Branch: `agent/issue-739-bug`
- Touched files: `docs/protocol.md`, `packages/app-core/src/screens/chat/use-chat-scroll.ts`, `packages/app-core/src/services/cursor.ts`, `packages/app-core/src/state/acp-backend-helpers.ts`, `packages/app-core/src/state/connection-actions.ts`, `packages/app-core/src/state/session-actions.ts`, `packages/app-core/src/state/session-event-actions.ts`, `packages/app-core/src/state/session-runtime.ts`, `packages/app-core/src/state/store-state.ts`, `packages/app-core/tests/cursor-frame.test.ts`, `packages/app-core/tests/session-recovery.test.ts`, `packages/app-core/tests/use-chat-scroll-tail.test.ts`, `packages/client-core/src/acp-client.ts`, `packages/client-core/tests/acp-client.test.ts`, `packages/plugin/src/acp/gateway.ts`, _(+11 more)_

### #740: feat: 新增 Git Worktree 隔离会话与一键分叉到独立 Worktree
- Author: `@dreamfarer-space` | Branch: `feat/worktree-session`
- Touched files: `docs/protocol.md`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/header-menu-popover.tsx`, `packages/app-core/src/screens/chat/session-info.tsx`, `packages/app-core/src/screens/chat/worktree-badge.tsx`, `packages/app-core/src/screens/chat/worktree-modals.tsx`, _(+50 more)_

### #682: fix(plugin): 隔离普通 Node Host 原生 WebRTC 到子进程并在崩溃时回退 werift
- Author: `@vccddd` | Branch: `agent/issue-594-bug-musl-aarch64-wrtc-peerconnection`
- Touched files: `README.ja.md`, `README.md`, `README.zh.md`, `docs/network.md`, `packages/plugin/src/native-rtc-helper.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/src/werift-rtc.ts`, `packages/plugin/tests/native-rtc-node-probe.test.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/plugin/tests/werift-rtc.test.ts`

## Hot-Zone Source Files (138)

- `.github/workflows/ci.yml` (#772, #757)
- `.github/workflows/harmony-hap.yml` (#756)
- `.github/workflows/release.yml` (#757)
- `apps/android/package.json` (#756)
- `apps/android/plugins/remote-notification-strings.cjs` (#756)
- `apps/harmony/.gitignore` (#806)
- `apps/harmony/entry/src/main/ets/entryability/EntryAbility.ets` (#810)
- `apps/harmony/entry/src/main/ets/net/HarnessClient.ets` (#810, #779)
- `apps/harmony/entry/src/main/ets/net/RelayTransport.ets` (#806, #804)
- `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets` (#779)
- `apps/harmony/entry/src/main/ets/net/TransportPreference.ets` (#806)
- `apps/harmony/entry/src/main/ets/net/WebRtcFallbackBudget.ets` (#804)
- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#810, #806)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#810, #806, #779)
- `apps/harmony/entry/src/main/ets/services/ConnectAttemptGuard.ets` (#806)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#810, #806)
- `apps/harmony/entry/src/main/ets/services/RtcBridge.ets` (#806)
- `apps/harmony/entry/src/main/ets/services/SecureStore.ets` (#806)
- `apps/harmony/entry/src/main/resources/rawfile/webrtc-bridge.html` (#806)
- `apps/harmony/entry/src/ohosTest/ets/testrunner/OpenHarmonyTestRunner.ets` (#756)
- `apps/harmony/entry/src/ohosTest/module.json5` (#756)
- `apps/harmony/scripts/run-ohos-test.sh` (#756)
- `fixtures/protocol/v1/control/model-share.json` (#788)
- `fixtures/protocol/v1/manifest.json` (#788)
- `packages/app-core/src/lib/gated-store.ts` (#756)
- `packages/app-core/src/lib/workspace-sessions.ts` (#779)
- `packages/app-core/src/locales/de-DE.ts` (#794, #740)
- `packages/app-core/src/locales/en-US.ts` (#794, #740)
- `packages/app-core/src/locales/es-ES.ts` (#794, #740)
- `packages/app-core/src/locales/fr-FR.ts` (#794, #740)
- `packages/app-core/src/locales/ja-JP.ts` (#794, #740)
- `packages/app-core/src/locales/ru-RU.ts` (#794, #740)
- `packages/app-core/src/locales/uk-UA.ts` (#794, #740)
- `packages/app-core/src/locales/zh-CN.ts` (#794, #740)
- `packages/app-core/src/locales/zh-TW.ts` (#794, #740)
- `packages/app-core/src/screens/bot/conversation.tsx` (#794, #757)
- `packages/app-core/src/screens/bot/styles.ts` (#794)
- `packages/app-core/src/screens/chat-screen.tsx` (#740)
- `packages/app-core/src/screens/chat/header-menu-popover.tsx` (#740)
- `packages/app-core/src/screens/chat/messages.tsx` (#794)
- `packages/app-core/src/screens/chat/session-info.tsx` (#740)
- `packages/app-core/src/screens/chat/use-chat-scroll.ts` (#747)
- `packages/app-core/src/screens/chat/worktree-badge.tsx` (#740)
- `packages/app-core/src/screens/chat/worktree-modals.tsx` (#740)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#779, #756, #740)
- `packages/app-core/src/screens/session-context-menu-modal.tsx` (#740)
- `packages/app-core/src/screens/workspace-modals.tsx` (#740)
- `packages/app-core/src/services/bot-catalog.ts` (#794, #757)
- `packages/app-core/src/services/connection.ts` (#773, #740)
- `packages/app-core/src/services/cursor.ts` (#747)
- `packages/app-core/src/services/remote-runtime.ts` (#773, #740)
- `packages/app-core/src/services/workspace-worktree.ts` (#740)
- `packages/app-core/src/state/acp-backend-helpers.ts` (#747)
- `packages/app-core/src/state/connection-actions.ts` (#779, #773, #747, #740)
- `packages/app-core/src/state/session-actions.ts` (#779, #747, #740)
- `packages/app-core/src/state/session-event-actions.ts` (#747)
- `packages/app-core/src/state/session-runtime.ts` (#779, #747)
- `packages/app-core/src/state/store-state.ts` (#779, #747, #740)
- `packages/app-core/src/state/store.ts` (#779, #740)
- `packages/app-core/src/state/workspace-actions.ts` (#779, #740)
- `packages/app-core/src/ui/components.tsx` (#740)
- `packages/client-core/src/acp-client.ts` (#747)
- `packages/client-core/src/harness-alpha-client.ts` (#779, #770)
- `packages/client-core/src/index.ts` (#740)
- `packages/client-core/src/remote-gateway.ts` (#779, #740)
- `packages/client-core/src/workspace-worktree-client.ts` (#740)
- `packages/plugin/src/acp/adapters/antigravity-process.ts` (#821)
- `packages/plugin/src/acp/adapters/cursor-process.ts` (#821)
- `packages/plugin/src/acp/adapters/opencode-process.ts` (#821)
- `packages/plugin/src/acp/backend-installer.ts` (#821)
- `packages/plugin/src/acp/backend-probe-cache.ts` (#821)
- `packages/plugin/src/acp/gateway.ts` (#821, #747, #740)
- `packages/plugin/src/acp/history-events.ts` (#747)
- `packages/plugin/src/acp/peer-bridge.ts` (#747)
- `packages/plugin/src/acp/virtual-contract.ts` (#747)
- `packages/plugin/src/acp/virtual-live.ts` (#747)
- `packages/plugin/src/acp/windows-spawn.ts` (#821)
- `packages/plugin/src/cli.ts` (#788)
- `packages/plugin/src/client-capabilities.ts` (#788, #747, #740)
- `packages/plugin/src/client-connection.ts` (#788)
- `packages/plugin/src/client-control.ts` (#740)
- `packages/plugin/src/client-locale.ts` (#822, #788, #740)
- `packages/plugin/src/client-runtime-contract.ts` (#747, #740)
- `packages/plugin/src/client-runtime.ts` (#788, #747, #740)
- `packages/plugin/src/client.ts` (#778)
- `packages/plugin/src/client/control-channel.ts` (#778)
- `packages/plugin/src/client/header.ts` (#740)
- `packages/plugin/src/client/model-sharing.ts` (#788)
- `packages/plugin/src/client/presentation.ts` (#740)
- `packages/plugin/src/client/settings.ts` (#788)
- `packages/plugin/src/client/shell.ts` (#788, #740)
- `packages/plugin/src/client/types.ts` (#740)
- `packages/plugin/src/client/workspaces.ts` (#740)
- `packages/plugin/src/codex/app-server.ts` (#821)
- `packages/plugin/src/codex/domain.ts` (#821, #740)
- `packages/plugin/src/config.ts` (#788)
- `packages/plugin/src/control-route.ts` (#778)
- `packages/plugin/src/control-runtime.ts` (#821, #788)
- `packages/plugin/src/harness-remote-bridge.ts` (#779, #770)
- `packages/plugin/src/identity-store.ts` (#788)
- `packages/plugin/src/index.ts` (#788, #779, #778)
- `packages/plugin/src/model-share/adapter.ts` (#788)
- `packages/plugin/src/model-share/borrower-coordinator.ts` (#788)
- `packages/plugin/src/model-share/borrower.ts` (#788)
- `packages/plugin/src/model-share/failures.ts` (#788)
- `packages/plugin/src/model-share/host.ts` (#788)
- `packages/plugin/src/model-share/index.ts` (#788)
- `packages/plugin/src/model-share/policy.ts` (#788)
- `packages/plugin/src/model-share/protocol.ts` (#788)
- `packages/plugin/src/model-share/settings-store.ts` (#788)
- `packages/plugin/src/native-rtc-helper.ts` (#682)
- `packages/plugin/src/plugin-route-bridge.ts` (#740)
- `packages/plugin/src/remote-acp-session-tools.ts` (#740)
- `packages/plugin/src/remote-compaction-operations.ts` (#740)
- `packages/plugin/src/remote-session-tools.ts` (#776, #740)
- `packages/plugin/src/remote-tools.ts` (#776, #740)
- `packages/plugin/src/rpc-router.ts` (#788, #740)
- `packages/plugin/src/server-connection.ts` (#823, #770, #682)
- `packages/plugin/src/service.ts` (#821, #788, #779, #770, #747, #740)
- `packages/plugin/src/session-list-cache.ts` (#779, #770)
- `packages/plugin/src/session-transfer.ts` (#779)
- `packages/plugin/src/werift-rtc.ts` (#682)
- `packages/plugin/src/workspace-git.ts` (#740)
- `packages/plugin/src/workspace-worktree.ts` (#740)
- `packages/plugin/src/worktree-route-guard.ts` (#740)
- `packages/protocol/src/index.ts` (#788, #779, #747, #740)
- `packages/protocol/src/model-share.ts` (#788)
- `packages/protocol/src/workspace-worktree.ts` (#740)
- `packages/webrtc/package.json` (#757)
- `packages/webrtc/src/control-lease.ts` (#823)
- `packages/webrtc/src/index.ts` (#770)
- `packages/webrtc/src/rtc-data-channel.ts` (#823)
- `packages/webrtc/src/serial-send.ts` (#770)
- `packages/webrtc/src/websocket-backpressure.ts` (#770)
- `scripts/check-repository-contracts.mjs` (#821, #788)
- `scripts/install.sh` (#772)
- `scripts/verify-dsh-plugin.mjs` (#757)
- `scripts/verify-install-migration.sh` (#772)

## Recent Open Upstream Issues (Top 29)

- #819: remoteTools 默认开：装完插件即向每个会话注入 14 个远程工具，约占工具定义 15% [area: host, area: plugins, area: ui, enhancement, performance]
- #818: 启动时同步探测 Codex/ACP 会把 Host 启动拖慢 60s+（codex.start() 同步前缀阻塞事件循环） [area: host, area: plugins, bug, performance]
- #817: [Bug]: 官方托管服务端（有 TURN）下，客户端约 5s 即回落中继（短于下发的 8s 预算），且 TURN 尝试无日志痕迹 [area: connection, area: host, bug, compatibility, enhancement, platform: android, status: upstream]
- #812: [Bug]: Windows 局域网(LAN)传输断开后不会自动重连，必须手动点击 [area: connection, area: host, bug, status: needs-info]
- #800: [Bug]: 对于同一个自建server（无turn）安卓版本6s到中继，鸿蒙版本12s到中继 [area: connection, area: server, bug, enhancement]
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
- #676: feat: 支持从远程客户端创建 git worktree 会话（避免同 workspace 并发改文件） [area: host, area: plugins, enhancement, platform: android, platform: web]
- #666: [Bug]: DSH Go移动端扫码授权失败 [area: connection, area: host, bug, compatibility, platform: android, status: needs-info]
- #650: [Feature]: 手机端统一置顶区——跨后端（DSH/Codex/ACP）、跨项目集中显示置顶会话（合并原 #651） [area: host, area: ui, enhancement, platform: android, platform: ios]
- #632: [Bug]: P2P 会话存活恰好 300.4 秒后被断开，命中 WEBRTC_LEASE_MS=3e5，connection.lease.ack 续租未生效 [area: connection, area: host, bug]
- #594: [Bug] musl/aarch64 上原生 wrtc 建 PeerConnection 段错误，直接把 Host 进程带走（0.6.7） [area: connection, area: host, bug, compatibility, status: upstream]
- #587: [Bug] Host-side session/message & session/list RPC loses target fields → zod error, while session/read with identical target works [area: host, bug]
- #546: [Bug]: HarmonyOS 真机连接必现断开：Host 在 WebRTC selected-path 探测未完成时拒绝回包并掐断整条隧道 [area: connection, bug, platform: harmony]
- #186: [Proposal] 建立 ds-harness-remote 自有的 Remote Plugin 体系 [area: host, area: plugins, area: ui, enhancement, platform: android, platform: web]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
