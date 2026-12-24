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
| `apps/harmony` | #1163, #1107 |
| `apps/ios` | #1107 |
| `apps/ios/ios` | #1107 |
| `apps/server` | #1009 |
| `apps/server/src` | #1163, #1162, #1161, #1160, #1159, #1158, #1009 |
| `cordis.patch.yml` | #1107 |
| `dsh-plugin.json` | #1107 |
| `package.json` | #1107 |
| `packages/app-core` | #1162, #1107 |
| `packages/app-core/src` | #1162 |
| `packages/app-core/src/locales` | #1162, #1147 |
| `packages/app-core/src/screens` | #1162, #1147, #1120, #1009 |
| `packages/app-core/src/services` | #1162, #1147, #1126, #1009 |
| `packages/app-core/src/state` | #1162 |
| `packages/client-core/src` | #1163, #1162, #1161, #1160, #1159, #1158, #1157, #1156, #1126, #1009 |
| `packages/p2p` | #1107 |
| `packages/p2p/src` | #1148 |
| `packages/plugin` | #1107 |
| `packages/plugin/src` | #1163, #1162, #1161, #1160, #1159, #1158, #1157, #1152, #1151, #1148, #1139, #1114, #1107, #1009 |
| `packages/plugin/src/client` | #1163, #1162, #1161, #1160, #1114, #1107 |
| `packages/plugin/src/codex` | #1151, #1126 |
| `packages/plugin/src/hive` | #1154, #1151 |
| `packages/protocol` | #1163, #1162, #1161, #1160, #1159, #1009 |
| `packages/protocol/src` | #1163, #1162, #1161, #1160, #1159, #1009 |
| `packages/tui` | #1107 |
| `packages/webrtc/src` | #1163, #1162, #1161, #1160, #1159, #1158, #1157, #1156, #1155 |

## Active Upstream Open PRs (20)

### #1163: feat(harmony): add connection admission
- Author: `@bin-bash-dev` | Draft: yes | Branch: `stack/09-harmony-admission`
- Touched files: `apps/harmony/entry/src/main/ets/net/ConnectionAdmission.ets`, `apps/harmony/entry/src/main/ets/net/RemoteClientCore.ets`, `apps/harmony/entry/src/main/ets/net/RemoteClientError.ets`, `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets`, `apps/harmony/entry/src/main/ets/net/TransportUpgrader.ets`, `apps/harmony/entry/src/main/ets/pages/Index.ets`, `apps/harmony/entry/src/main/ets/services/AppRuntime.ets`, `apps/harmony/entry/src/main/ets/services/I18n.ets`, `apps/harmony/entry/src/main/ets/services/SecureStore.ets`, `apps/harmony/entry/src/main/ets/ui/ConnectionScreen.ets`, `apps/harmony/tests/connect-attempt.test.ts`, `apps/harmony/tests/connection-admission.test.ts`, `apps/harmony/tests/secure-store.test.ts`, `apps/server/src/store.ts`, `apps/server/tests/refresh-recovery.test.ts`, _(+59 more)_

### #1162: feat(app-core): add mobile connection admission
- Author: `@bin-bash-dev` | Draft: yes | Branch: `stack/08-mobile-admission`
- Touched files: `apps/server/src/store.ts`, `apps/server/tests/refresh-recovery.test.ts`, `docs/design/plugin/functional-design.md`, `docs/device-pairing-v1.md`, `docs/end-to-end-encryption.md`, `docs/network.md`, `docs/plugin-integration.md`, `docs/protocol.md`, `packages/app-core/App.tsx`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, _(+68 more)_

### #1161: feat(plugin): add desktop connection admission
- Author: `@bin-bash-dev` | Draft: yes | Branch: `stack/07-desktop-admission`
- Touched files: `apps/server/src/store.ts`, `apps/server/tests/refresh-recovery.test.ts`, `docs/design/plugin/functional-design.md`, `docs/device-pairing-v1.md`, `docs/end-to-end-encryption.md`, `docs/network.md`, `docs/plugin-integration.md`, `docs/protocol.md`, `packages/client-core/src/acp-client.ts`, `packages/client-core/src/admission.ts`, `packages/client-core/src/chunked-transfer.ts`, `packages/client-core/src/codex-client.ts`, `packages/client-core/src/errors.ts`, `packages/client-core/src/index.ts`, `packages/client-core/tests/chunked-transfer.test.ts`, _(+63 more)_

### #1160: feat(plugin): enforce post-Noise connection admission
- Author: `@bin-bash-dev` | Draft: yes | Branch: `stack/06-host-admission`
- Touched files: `apps/server/src/store.ts`, `apps/server/tests/refresh-recovery.test.ts`, `docs/design/plugin/functional-design.md`, `docs/device-pairing-v1.md`, `docs/end-to-end-encryption.md`, `docs/network.md`, `docs/plugin-integration.md`, `docs/protocol.md`, `packages/client-core/src/acp-client.ts`, `packages/client-core/src/admission.ts`, `packages/client-core/src/chunked-transfer.ts`, `packages/client-core/src/codex-client.ts`, `packages/client-core/src/errors.ts`, `packages/client-core/src/index.ts`, `packages/client-core/tests/chunked-transfer.test.ts`, _(+45 more)_

### #1159: feat(protocol): add post-Noise admission core
- Author: `@bin-bash-dev` | Draft: yes | Branch: `stack/05-admission-core`
- Touched files: `apps/server/src/store.ts`, `apps/server/tests/refresh-recovery.test.ts`, `docs/end-to-end-encryption.md`, `docs/network.md`, `docs/protocol.md`, `packages/client-core/src/acp-client.ts`, `packages/client-core/src/admission.ts`, `packages/client-core/src/chunked-transfer.ts`, `packages/client-core/src/codex-client.ts`, `packages/client-core/src/errors.ts`, `packages/client-core/src/index.ts`, `packages/client-core/tests/chunked-transfer.test.ts`, `packages/client-core/tests/connection-admission.test.ts`, `packages/plugin/src/control-route.ts`, `packages/plugin/src/harness-remote-bridge.ts`, _(+27 more)_

### #1158: fix(server): harden refresh history and device metadata
- Author: `@bin-bash-dev` | Draft: yes | Branch: `stack/04-server-hardening`
- Touched files: `apps/server/src/store.ts`, `apps/server/tests/refresh-recovery.test.ts`, `packages/client-core/src/acp-client.ts`, `packages/client-core/src/chunked-transfer.ts`, `packages/client-core/src/codex-client.ts`, `packages/client-core/tests/chunked-transfer.test.ts`, `packages/plugin/src/control-route.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/loopback-host.ts`, `packages/plugin/src/remote-directory-browser.ts`, `packages/plugin/src/remote-file-download.ts`, `packages/plugin/src/server-credentials.ts`, `packages/plugin/src/workspace-path-guard.ts`, `packages/plugin/src/workspace-upload.ts`, `packages/plugin/tests/control-stream.test.ts`, _(+12 more)_

### #1157: fix(plugin): harden control and workspace boundaries
- Author: `@bin-bash-dev` | Draft: yes | Branch: `stack/03-host-boundaries`
- Touched files: `packages/client-core/src/acp-client.ts`, `packages/client-core/src/chunked-transfer.ts`, `packages/client-core/src/codex-client.ts`, `packages/client-core/tests/chunked-transfer.test.ts`, `packages/plugin/src/control-route.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/loopback-host.ts`, `packages/plugin/src/remote-directory-browser.ts`, `packages/plugin/src/remote-file-download.ts`, `packages/plugin/src/server-credentials.ts`, `packages/plugin/src/workspace-path-guard.ts`, `packages/plugin/src/workspace-upload.ts`, `packages/plugin/tests/control-stream.test.ts`, `packages/plugin/tests/harness-remote-bridge.test.ts`, `packages/plugin/tests/host-pairing.test.ts`, _(+10 more)_

### #1156: refactor(client-core): share bounded chunk transfers
- Author: `@bin-bash-dev` | Draft: yes | Branch: `stack/02-client-transfer`
- Touched files: `packages/client-core/src/acp-client.ts`, `packages/client-core/src/chunked-transfer.ts`, `packages/client-core/src/codex-client.ts`, `packages/client-core/tests/chunked-transfer.test.ts`, `packages/webrtc/src/adaptive-transport.ts`, `packages/webrtc/src/control-lease.ts`, `packages/webrtc/tests/adaptive-transport-boundaries.test.ts`, `packages/webrtc/tests/control-lease.test.ts`

### #1155: fix(webrtc): close relay recovery races
- Author: `@bin-bash-dev` | Draft: yes | Branch: `stack/01-webrtc-recovery`
- Touched files: `packages/webrtc/src/adaptive-transport.ts`, `packages/webrtc/src/control-lease.ts`, `packages/webrtc/tests/adaptive-transport-boundaries.test.ts`, `packages/webrtc/tests/control-lease.test.ts`

### #1154: fix(plugin): follow the directly connected Hive node (#1127)
- Author: `@RamiNoodle733` | Branch: `fix/hive-direct-owner-discovery`
- Touched files: `docs/protocol.md`, `packages/plugin/src/hive/feed.ts`, `packages/plugin/src/hive/neighbours.ts`, `packages/plugin/tests/hive-guest.test.ts`, `packages/plugin/tests/hive.test.ts`

### #1152: perf(plugin): 中继重连时优先发送会话首屏与上翻历史
- Author: `@ltmroberthk915` | Branch: `fix/go-relay-recovery`
- Touched files: `packages/plugin/src/connection-controller.ts`, `packages/plugin/src/relay-session-queue.ts`, `packages/plugin/tests/relay-session-queue.test.ts`

### #1151: feat(plugin): 为 DSH Go 增加可选的 Codex 单聊历史恢复与只读跟随
- Author: `@ltmroberthk915` | Branch: `fix/go-codex-recovery`
- Touched files: `docs/codex-remote.md`, `packages/plugin/src/codex/desktop-activity.ts`, `packages/plugin/src/codex/domain.ts`, `packages/plugin/src/codex/history-reader.ts`, `packages/plugin/src/codex/peer-bridge.ts`, `packages/plugin/src/codex/visible-drafts.ts`, `packages/plugin/src/harness-remote-bridge.ts`, `packages/plugin/src/hive/codex-observers.ts`, `packages/plugin/src/hive/codex-submissions.ts`, `packages/plugin/src/hive/feed.ts`, `packages/plugin/src/hive/history.ts`, `packages/plugin/src/hive/host.ts`, `packages/plugin/src/hive/not-live.ts`, `packages/plugin/src/service.ts`, `packages/plugin/tests/go-desktop-activity.test.ts`, _(+12 more)_

### #1148: fix(p2p): 释放终止的 RTC 连接，避免中继建连阻塞控制通道
- Author: `@ltmroberthk915` | Branch: `fix/go-rtc-recovery`
- Touched files: `packages/p2p/src/rtc-data-channel.ts`, `packages/p2p/tests/rtc-data-channel.test.ts`, `packages/plugin/src/server-connection.ts`, `packages/plugin/tests/server-connection.test.ts`, `packages/plugin/tests/werift-rtc.test.ts`

### #1147: feat(app-core): add static HTML workspace file preview
- Author: `@rong5690001` | Branch: `feat/android-html-preview`
- Touched files: `apps/android/README.md`, `docs/design/DESIGN.md`, `packages/app-core/AGENTS.md`, `packages/app-core/src/locales/de-DE.ts`, `packages/app-core/src/locales/en-US.ts`, `packages/app-core/src/locales/es-ES.ts`, `packages/app-core/src/locales/fr-FR.ts`, `packages/app-core/src/locales/ja-JP.ts`, `packages/app-core/src/locales/pt-BR.ts`, `packages/app-core/src/locales/ru-RU.ts`, `packages/app-core/src/locales/uk-UA.ts`, `packages/app-core/src/locales/zh-CN.ts`, `packages/app-core/src/locales/zh-TW.ts`, `packages/app-core/src/screens/html-preview.tsx`, `packages/app-core/src/screens/workspace-file-viewer.tsx`, _(+3 more)_

### #1139: perf(plugin): bound native RTC helper IPC writes
- Author: `@luojiyin1987` | Draft: yes | Branch: `perf/native-rtc-helper-ipc-backpressure`
- Touched files: `packages/plugin/src/native-rtc-helper.ts`, `packages/plugin/tests/native-rtc-ipc-backpressure.test.ts`

### #1126: fix(codex): list writer-locked and CLI/exec-lineage threads across remote clients
- Author: `@gongfpp` | Branch: `fix/1125-thread-list-full-visibility`
- Touched files: `packages/app-core/src/services/codex.ts`, `packages/app-core/tests/codex.test.ts`, `packages/client-core/src/codex-client.ts`, `packages/client-core/tests/codex-client.test.ts`, `packages/plugin/src/codex/rpc-handlers.ts`, `packages/plugin/src/codex/thread-pages.ts`, `packages/plugin/src/codex/virtual-catalog.ts`, `packages/plugin/src/codex/workspace-authority.ts`, `packages/plugin/tests/codex-domain.test.ts`, `packages/plugin/tests/codex-subsystems.test.ts`, `packages/plugin/tests/hive.test.ts`

### #1120: feat(app-core): 增强会话列表 5 态语义化状态指示（手机与平板通用）
- Author: `@canghai666x` | Branch: `feat/session-row-status-indicator`
- Touched files: `packages/app-core/src/screens/host-sessions-drawer.tsx`, `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx`, `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx`, `packages/app-core/src/screens/host-sessions-drawer/styles.ts`, `packages/app-core/src/screens/host-sessions-drawer/types.ts`

### #1114: fix(plugin): stabilize the Remote sidebar entry and preserve connections when returning to local workspaces
- Author: `@zzalancelot` | Branch: `codex/sidebar-back-keep-connection`
- Touched files: `docs/design/plugin/functional-design.md`, `packages/plugin/src/client-control.ts`, `packages/plugin/src/client-locale.ts`, `packages/plugin/src/client-runtime.ts`, `packages/plugin/src/client.ts`, `packages/plugin/src/client/footer-lane.ts`, `packages/plugin/src/client/header.ts`, `packages/plugin/src/client/shell.ts`, `packages/plugin/src/client/types.ts`, `packages/plugin/src/client/workspaces.ts`, `packages/plugin/src/status-stream.ts`, `packages/plugin/tests/client-connection-pool.test.ts`, `packages/plugin/tests/footer-lane.test.ts`, `packages/plugin/tests/status-stream.test.ts`, `packages/plugin/tests/workspace-selection-resume.test.ts`

### #1107: feat(plugin): aggregate remote sessions and optional non-DSH workspaces
- Author: `@Railhz` | Branch: `feat/session-aggregation`
- Touched files: `README.md`, `apps/android/app.json`, `apps/android/package.json`, `apps/harmony/AppScope/app.json5`, `apps/harmony/entry/src/main/ets/net/ServerApi.ets`, `apps/ios/app.json`, `apps/ios/ios/DSHRemote.xcodeproj/project.pbxproj`, `apps/ios/ios/DSHRemote/Info.plist`, `apps/ios/package.json`, `cordis.patch.yml`, `docs/CHANGELOG.md`, `docs/session-aggregation.md`, `docs/session-aggregation.zh.md`, `dsh-plugin.json`, `package.json`, _(+24 more)_

### #1009: feat(server): add configurable TURN/Relay upload limit
- Author: `@Yubiao-Li` | Branch: `feat/server-configurable-relay-upload-limit`
- Touched files: `apps/server/.env.example`, `apps/server/README.md`, `apps/server/README.zh.md`, `apps/server/compose.yaml`, `apps/server/src/config.ts`, `apps/server/src/gateway.ts`, `apps/server/src/main.ts`, `apps/server/src/server.ts`, `apps/server/tests/server.test.ts`, `docs/design/plugin/functional-design.md`, `docs/protocol.md`, `packages/app-core/src/screens/chat-files.ts`, `packages/app-core/src/screens/chat-screen.tsx`, `packages/app-core/src/screens/chat/use-chat-attachments.ts`, `packages/app-core/src/screens/workspace-file-viewer.tsx`, _(+29 more)_

## Hot-Zone Source Files (150)

- `apps/android/app.json` (#1107)
- `apps/android/package.json` (#1107)
- `apps/harmony/AppScope/app.json5` (#1107)
- `apps/harmony/entry/src/main/ets/net/ConnectionAdmission.ets` (#1163)
- `apps/harmony/entry/src/main/ets/net/RemoteClientCore.ets` (#1163)
- `apps/harmony/entry/src/main/ets/net/RemoteClientError.ets` (#1163)
- `apps/harmony/entry/src/main/ets/net/RemoteGateway.ets` (#1163)
- `apps/harmony/entry/src/main/ets/net/ServerApi.ets` (#1107)
- `apps/harmony/entry/src/main/ets/net/TransportUpgrader.ets` (#1163)
- `apps/harmony/entry/src/main/ets/pages/Index.ets` (#1163)
- `apps/harmony/entry/src/main/ets/services/AppRuntime.ets` (#1163)
- `apps/harmony/entry/src/main/ets/services/I18n.ets` (#1163)
- `apps/harmony/entry/src/main/ets/services/SecureStore.ets` (#1163)
- `apps/harmony/entry/src/main/ets/ui/ConnectionScreen.ets` (#1163)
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
- `apps/server/src/store.ts` (#1163, #1162, #1161, #1160, #1159, #1158)
- `cordis.patch.yml` (#1107)
- `dsh-plugin.json` (#1107)
- `package.json` (#1107)
- `packages/app-core/App.tsx` (#1162)
- `packages/app-core/package.json` (#1107)
- `packages/app-core/src/locales/de-DE.ts` (#1162, #1147)
- `packages/app-core/src/locales/en-US.ts` (#1162, #1147)
- `packages/app-core/src/locales/es-ES.ts` (#1162, #1147)
- `packages/app-core/src/locales/fr-FR.ts` (#1162, #1147)
- `packages/app-core/src/locales/ja-JP.ts` (#1162, #1147)
- `packages/app-core/src/locales/pt-BR.ts` (#1162, #1147)
- `packages/app-core/src/locales/ru-RU.ts` (#1162, #1147)
- `packages/app-core/src/locales/uk-UA.ts` (#1162, #1147)
- `packages/app-core/src/locales/zh-CN.ts` (#1162, #1147)
- `packages/app-core/src/locales/zh-TW.ts` (#1162, #1147)
- `packages/app-core/src/screens/admission-prompt.tsx` (#1162)
- `packages/app-core/src/screens/chat-files.ts` (#1009)
- `packages/app-core/src/screens/chat-screen.tsx` (#1009)
- `packages/app-core/src/screens/chat/use-chat-attachments.ts` (#1009)
- `packages/app-core/src/screens/host-sessions-drawer.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/host-sessions-drawer-body.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/session-list-row.tsx` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/styles.ts` (#1120)
- `packages/app-core/src/screens/host-sessions-drawer/types.ts` (#1120)
- `packages/app-core/src/screens/html-preview.tsx` (#1147)
- `packages/app-core/src/screens/workspace-file-viewer.tsx` (#1147, #1009)
- `packages/app-core/src/screens/workspace-files-panel.tsx` (#1009)
- `packages/app-core/src/services/admission.ts` (#1162)
- `packages/app-core/src/services/codex.ts` (#1126)
- `packages/app-core/src/services/connection.ts` (#1162, #1009)
- `packages/app-core/src/services/html-preview.ts` (#1147)
- `packages/app-core/src/services/inbound-share-apply.ts` (#1009)
- `packages/app-core/src/services/secure-store.ts` (#1162)
- `packages/app-core/src/services/secure-transport.ts` (#1162)
- `packages/app-core/src/services/storage.ts` (#1162)
- `packages/app-core/src/services/workspace-file-preview.ts` (#1147)
- `packages/app-core/src/state/connection-actions.ts` (#1162)
- `packages/app-core/src/state/store-state.ts` (#1162)
- `packages/app-core/src/types.ts` (#1162)
- `packages/client-core/src/acp-client.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157, #1156)
- `packages/client-core/src/admission.ts` (#1163, #1162, #1161, #1160, #1159)
- `packages/client-core/src/chunked-transfer.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157, #1156)
- `packages/client-core/src/codex-client.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157, #1156, #1126)
- `packages/client-core/src/errors.ts` (#1163, #1162, #1161, #1160, #1159)
- `packages/client-core/src/index.ts` (#1163, #1162, #1161, #1160, #1159)
- `packages/client-core/src/remote-gateway.ts` (#1009)
- `packages/client-core/src/workspace-download.ts` (#1009)
- `packages/p2p/package.json` (#1107)
- `packages/p2p/src/rtc-data-channel.ts` (#1148)
- `packages/plugin/cordis.patch.yml` (#1107)
- `packages/plugin/dsh-plugin.json` (#1107)
- `packages/plugin/package.json` (#1107)
- `packages/plugin/src/admission-token-store.ts` (#1161)
- `packages/plugin/src/admission-ui-contract.ts` (#1161)
- `packages/plugin/src/client-admission.ts` (#1161)
- `packages/plugin/src/client-capabilities.ts` (#1009)
- `packages/plugin/src/client-connection.ts` (#1161)
- `packages/plugin/src/client-control.ts` (#1161, #1114, #1107)
- `packages/plugin/src/client-locale.ts` (#1163, #1162, #1161, #1160, #1114, #1107)
- `packages/plugin/src/client-runtime-contract.ts` (#1163, #1162, #1161, #1160, #1009)
- `packages/plugin/src/client-runtime.ts` (#1161, #1114, #1107, #1009)
- `packages/plugin/src/client-secure-transport.ts` (#1161)
- `packages/plugin/src/client.ts` (#1161, #1114, #1107)
- `packages/plugin/src/client/admission.ts` (#1161)
- `packages/plugin/src/client/federated-session-section.ts` (#1107)
- `packages/plugin/src/client/footer-lane.ts` (#1114)
- `packages/plugin/src/client/header.ts` (#1114)
- `packages/plugin/src/client/host-admission.ts` (#1163, #1162, #1161, #1160)
- `packages/plugin/src/client/presentation.ts` (#1161)
- `packages/plugin/src/client/settings.ts` (#1163, #1162, #1161, #1160)
- `packages/plugin/src/client/shell.ts` (#1114, #1107)
- `packages/plugin/src/client/types.ts` (#1161, #1114, #1107)
- `packages/plugin/src/client/workspaces.ts` (#1161, #1114, #1107)
- `packages/plugin/src/codex/desktop-activity.ts` (#1151)
- `packages/plugin/src/codex/domain.ts` (#1151)
- `packages/plugin/src/codex/history-reader.ts` (#1151)
- `packages/plugin/src/codex/peer-bridge.ts` (#1151)
- `packages/plugin/src/codex/rpc-handlers.ts` (#1126)
- `packages/plugin/src/codex/thread-pages.ts` (#1126)
- `packages/plugin/src/codex/virtual-catalog.ts` (#1126)
- `packages/plugin/src/codex/visible-drafts.ts` (#1151)
- `packages/plugin/src/codex/workspace-authority.ts` (#1126)
- `packages/plugin/src/config.ts` (#1107)
- `packages/plugin/src/connection-controller.ts` (#1152, #1009)
- `packages/plugin/src/control-route.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157)
- `packages/plugin/src/control-runtime.ts` (#1163, #1162, #1161, #1160, #1107)
- `packages/plugin/src/federated-sessions.ts` (#1107)
- `packages/plugin/src/harness-remote-bridge.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157, #1151, #1009)
- `packages/plugin/src/hive/codex-observers.ts` (#1151)
- `packages/plugin/src/hive/codex-submissions.ts` (#1151)
- `packages/plugin/src/hive/feed.ts` (#1154, #1151)
- `packages/plugin/src/hive/history.ts` (#1151)
- `packages/plugin/src/hive/host.ts` (#1151)
- `packages/plugin/src/hive/neighbours.ts` (#1154)
- `packages/plugin/src/hive/not-live.ts` (#1151)
- `packages/plugin/src/host-admission.ts` (#1163, #1162, #1161, #1160)
- `packages/plugin/src/identity-store.ts` (#1163, #1162, #1161, #1160)
- `packages/plugin/src/index.ts` (#1161)
- `packages/plugin/src/loopback-host.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157)
- `packages/plugin/src/native-rtc-helper.ts` (#1139)
- `packages/plugin/src/relay-session-queue.ts` (#1152)
- `packages/plugin/src/remote-directory-browser.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157)
- `packages/plugin/src/remote-file-download.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157)
- `packages/plugin/src/remote-file-upload.ts` (#1009)
- `packages/plugin/src/remote-upload-client.ts` (#1009)
- `packages/plugin/src/server-connection.ts` (#1163, #1162, #1161, #1160, #1148, #1009)
- `packages/plugin/src/server-credentials.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157)
- `packages/plugin/src/service.ts` (#1163, #1162, #1161, #1160, #1151, #1009)
- `packages/plugin/src/status-stream.ts` (#1114)
- `packages/plugin/src/typert-gateway-switch.ts` (#1107)
- `packages/plugin/src/types.ts` (#1009)
- `packages/plugin/src/version.ts` (#1107)
- `packages/plugin/src/workspace-path-guard.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157)
- `packages/plugin/src/workspace-transfer-limits.ts` (#1009)
- `packages/plugin/src/workspace-upload.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157, #1009)
- `packages/protocol/fixtures/protocol/v1/admission/policy.json` (#1163, #1162, #1161, #1160, #1159)
- `packages/protocol/fixtures/protocol/v1/control/connect.json` (#1009)
- `packages/protocol/fixtures/protocol/v1/manifest.json` (#1163, #1162, #1161, #1160, #1159)
- `packages/protocol/package.json` (#1009)
- `packages/protocol/src/admission.ts` (#1163, #1162, #1161, #1160, #1159)
- `packages/protocol/src/format.ts` (#1009)
- `packages/protocol/src/index.ts` (#1163, #1162, #1161, #1160, #1159, #1009)
- `packages/tui/package.json` (#1107)
- `packages/webrtc/src/adaptive-transport.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157, #1156, #1155)
- `packages/webrtc/src/control-lease.ts` (#1163, #1162, #1161, #1160, #1159, #1158, #1157, #1156, #1155)

## Recent Open Upstream Issues (Top 30)

- #1145: [Bug]: P2P 模式大响应/流式事件导致队头阻塞，stream.open 约 15 秒超时 [area: connection, area: host, bug, compatibility, performance]
- #1138: [Feature/UX] Computer Use 本地审批被拦下时，请向远程客户端同步只读的「等待主机确认」状态 [area: host, area: ui, compatibility, enhancement, security]
- #1133: [Feature]: 保存多个 Server 配置，并支持在自建 Server 与托管 Server 之间快速切换 [area: connection, area: ui, enhancement, platform: android, platform: ios]
- #1131: [Bug]: 0.6.12 仍在 Android/Relay 下因并发 session/list 背压反复断线（#766 回归） [area: connection, area: host, bug, compatibility, performance, platform: android, status: upstream]
- #1130: [Feature]: 允许本机显式信任已登记的工作区根目录，解决 home 工作区与外部 Agent 路径守卫冲突 [area: host, area: plugins, compatibility, enhancement, security]
- #1129: [Bug]: 直连外部 Agent 新对话打开即被判为已停止：同一认证连接上的后续 AgentChannel 被误当作 hiveOnly 访客 [area: host, area: plugins, bug, compatibility]
- #1128: [Feature]: 同一账号下支持服务端强制的设备单向控制权限（全控 / 仅被控）与多控制端授权 [area: host, area: server, area: ui, enhancement, security]
- #1127: [Bug]: Hive 房间由 dsh-Go 桌面端创建时，能添加远端 DSH，但远端收不到用户消息 [area: host, area: plugins, bug, compatibility]
- #1125: [Codex] thread/list default view hides writer-locked threads and exec/CLI-lineage sessions from remote clients (pass useStateDbOnly: true + full sourceKinds) [area: host, area: plugins, bug, compatibility]
- #1123: [Feature]: 公司受限网络下 relay 分配 100% 命中不可达节点（*.r2049.cn 被防火墙拦截），希望支持多中继候选或中继偏好 [area: connection, area: host, area: server, compatibility, enhancement]
- #1108: [Bug]: "system/message" carries non-JSON-serializable data on DSH 0.3.0-rc.4 [area: host, bug, compatibility]
- #1100: [Bug] Self-hosted Server: Host remains MEMBERSHIP_REQUIRED after device removal and re-login [area: connection, area: server, bug]
- #1084: [Bug]: Desktop Remote mode still freezes after #1079: endpoint is not allowed and UI unresponsive over TURN, P2P and pure Relay
- #1066: [Bug]: dsh.r2049.cn 控制连接频繁超时 / 每 40–60 秒重连，手机端主机显示离线 [area: connection, area: host, area: server, bug, status: upstream]
- #1054: [Feature]: 评估升级 Expo SDK 58 / React Native 0.88，改善长会话滚动稳定性 [area: ui, compatibility, enhancement, performance, platform: android, platform: ios]
- #1047: [Bug]: [iOS 0.6.11] 空闲会话中聊天列表约 12Hz 在两个滚动位置间反复回跳（相距 836px，期间零请求） [area: ui, bug, platform: ios, status: needs-reproduction]
- #1037: [Bug]: Remote Web 连接 Codex 时，TURN 下工作区大图持续转圈并加载失败，切换 Relay 后正常 [area: connection, area: host, bug, platform: ios, platform: web, status: needs-info]
- #1008: [Feature]: 移动端显示 DeepSeek 官方账户余额 [area: host, area: ui, enhancement, platform: android, platform: ios]
- #996: [性能]: Host 与 React Native 客户端高频热路径排查（按触发频率排序） [area: connection, area: host, area: plugins, area: ui, enhancement, performance, platform: android, platform: ios]
- #980: [Bug]: 远程工作台 UI 全面排查与修复：统一各页面的视觉层级、布局与交互反馈 [area: host, area: plugins, area: ui, bug]
- #873: [Bug]: ACP 与 AGY (Antigravity) 在移动端 App 使用体验现状问题梳理 [area: host, area: plugins, area: ui, bug, platform: android, platform: ios]
- #827: [Bug]: [Android][0.6.9] 拍照返回后提示重新连接，刚拍的照片从输入框丢失（主机侧观测到 7 次 CONNECTION_REPLACED） [area: connection, area: ui, bug, compatibility, platform: android]
- #826: [Bug][v0.6.9] Host↔Server 控制连接心跳精确 3×25s 超时（silentMs 75014~75019），credential_refresh 重试把恢复拖到 196 秒 [area: connection, area: host, bug, performance]
- #769: [Feature]: 远程通信与 Relay 传输系统性优化建议（会话分页增量、优先级队列、二进制压缩协议与多网卡直连治理） [area: connection, area: host, area: server, compatibility, enhancement, performance, platform: android, platform: ios, platform: web]
- #746: Hosted installer fails with user-managed Node and mixed pnpm stores [area: host, area: server, bug, compatibility, documentation]
- #739: [Bug]: 事件序列模型失效 [area: connection, area: host, area: ui, bug, compatibility, platform: android]
- #736: [Bug][Android] 回复中的段落/列表项无法跨块选择，只能一段一段复制（RN 选区绑定单个 Text；电脑端正常） [area: ui, bug, enhancement, platform: android, platform: ios]
- #698: [Bug][Android] 切后台/息屏即断：WebRTC 数据通道被系统冻结，主机侧确认为对端主动关闭（821 次全为 WebRTC data channel closed.） [area: connection, bug, platform: android, status: needs-info]
- #119: DS Harness Remote 内测群招募 / Beta Testing Group [announcement]
- #20: iOS 版本内测招募 / iOS Beta Testing [announcement, platform: ios]
