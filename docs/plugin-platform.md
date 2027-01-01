# 通用第三方插件平台开发指南（`plugin.platform.v1`）

本文面向希望将第三方 DSH 插件以**零 Remote 私有依赖、零宿主硬编码**接入 DSH Remote 移动与桌面生态（PC Client Mode、Android、iOS、HarmonyOS）的开发者，说明统一架构、接入契约、声明式原生 UI Schema v1 以及必须遵守的安全红线与生命周期约定。

- 完整线协议与字段边界约束见 [Remote Protocol v1 — `plugin.platform.v1`](protocol.md#universal-third-party-plugin-platform-pluginplatformv1)。
- 独立可运行声明式 UI 插件示例见 [`examples/dsh-notes-plugin/`](../examples/dsh-notes-plugin/)。
- 纯后端 RPC / HTTP 授权插件示例见 [`examples/dsh-rpc-demo/`](../examples/dsh-rpc-demo/)。

---

## 1. 统一架构概览

`plugin.platform.v1` 复用了 DSH Remote 现有的第三方插件发现与授权基础设施（`RemoteRpcCatalog`、`RemoteRpcPolicy`、`remoteRpcPluginGrants`、`settings.remoteRpcPlugin.set`），不另起第二套授权模型、不维护第二份插件配置，也不复制一套 HTTP 转发层：

1. **Host 侧统一发现与包名归属校验（`packages/plugin/src/plugin-platform/` + `packages/plugin/src/remote-rpc-plugins.ts`）**
   - `PluginPlatformRegistry` 在 Host 本地监听 Cordis 运行时服务注册，自动发现带有公开契约符号 `Symbol.for('dsh.remote.plugin.v1')` 的第三方插件贡献。
   - **真实 Cordis Fiber + Loader 包名归属验证**：Host 必须核验提供服务的 Cordis fiber 与 `loader` 活动插件记录，拒绝伪造 fiber、未知包名、内置/保留 `pluginId`（如 `ds-bot`、`dsh-grind`、`usage-quota`、`remote`）、内置包以及重名 `pluginId` 冲突。
   - **统一授权快照（`remoteRpcPluginGrants`）**：每个声明式 UI 插件的授权端点以精确格式注册进 `RemoteRpcCatalog`：
     - `ui <pluginId>/describe`（页面描述读取）
     - `ui <pluginId>/action/<actionId>`（仅限插件在 `manifest.declaredActions` 中显式声明的交互动作）
   - 所有新发现插件默认 **fail-closed**（`status: 'disabled-on-host'`）。管理员在 Host 本地 **Remote 设置 → 第三方插件授权** 中开启对应包的开关后，系统按当前端点快照授予权限；若插件后续升级新增了 `declaredActions`，旧授权快照**不会**自动放行新增动作，Host 设置页会提示更新授权。
   - Host 在已认证 Noise 通道的 `harness.transport.describe` 响应中宣告能力 `plugin.platform.v1` 并附带只读 `pluginCatalog` 摘要；未升级的旧版 Host 不会宣告该能力，客户端静默降级、不发起任何 `plugin.platform.v1` RPC。
2. **职责边界清晰的受控 RPC 通道（`PluginPlatformBridge`）**
   - 声明式原生 UI 通过已认证 Noise 通道上的 3 个受控 RPC 方法执行：
     - `plugin.catalog.list`：查询插件目录及只读状态/权限摘要（含 `packageName`、`declaredActions`、`grantedEndpoints`、`pendingEndpoints`）。
     - `plugin.ui.describe`：获取某个 `ready` 且已授权 `ui <pluginId>/describe` 的插件指定页面的 `DeclarativeUiDocument`。
     - `plugin.ui.action`：执行某个已声明且已授权 `ui <pluginId>/action/<actionId>` 的交互动作，返回 6 种受控 `PluginUiActionResult` 之一。
   - 普通第三方插件后端 RPC / HTTP / 流式能力继续完全复用上游既有通道：`plugin.route.call`、`harness.remote.call`、`plugin.stream.v1`，与声明式 UI 共用同一个 Host 本地包级授权开关。
3. **跨端共享协议与客户端内核（`packages/protocol`、`packages/client-core`）**
   - `packages/protocol` 提供严格 Zod schema、节点数/嵌套深度限制、原型污染与危险脚本拦截，以及未知节点向 `unknown` 的安全降级。
   - `packages/client-core` 提供 `PluginPlatformClient`、表单初始化与校验工具、以及状态分组排序逻辑，强制执行连接代次隔离（`CONNECTION_STALE`）、断连中止（`ABORTED`）与写操作单飞防重入（`MUTATION_IN_FLIGHT`）。
4. **多端统一应用中心与纯原生渲染**
   - **Android / iOS（`packages/app-core`）**：统一收敛在既有四宫格应用中心（`ModeSwitchButton`）中，保留 DS Bot、完整 DSH Grind 与用量配额（Usage Quota）且零重复入口，并在同一网格动态追加已发现的第三方声明式插件；点击 `ready` 插件直接打开原生 `DeclarativePluginScreen`，点击未授权/不可用插件打开只读权限说明。
   - **HarmonyOS（`apps/harmony`）**：纯 ArkUI 原生应用中心（`AppCenterPage.ets`）与声明式渲染页（`DeclarativePluginPage.ets`），零 WebView。
   - **PC Client Mode（`packages/plugin/src/client/plugin-platform.ts`）**：基于 `React.createElement` 的纯 DOM 文本安全渲染器，零 HTML 注入。

---

## 2. 第三方 DSH 插件接入指南

第三方插件只需在 Cordis `Context` 中提供任意服务对象，并在其上挂载全局公开契约符号 `Symbol.for('dsh.remote.plugin.v1')`（对应常量 `REMOTE_PLUGIN_CONTRIBUTION_SYMBOL`），无需导入任何 DSH Remote 私有源码，也无需在 Remote 内硬编码插件名。当插件 fiber 释放时会自动注销并中止所有在途调用。

完整独立可运行示例见 [`examples/dsh-notes-plugin/index.js`](../examples/dsh-notes-plugin/index.js)。最小接入结构如下：

```js
const REMOTE_PLUGIN_SYMBOL = Symbol.for('dsh.remote.plugin.v1')

export default {
  name: 'dsh-notes-plugin',
  apply(ctx) {
    ctx.provide('dshNotesPlugin', {
      [REMOTE_PLUGIN_SYMBOL]: {
        manifest: {
          pluginId: 'dsh-notes',
          displayName: 'Notes & Todo',
          description: '快速查看与记录本地笔记',
          version: '1.0.0',
          icon: 'file',
          category: 'productivity',
          uiMode: 'declarative-native',
          capabilities: ['declarative-ui.v1'],
          entryScreen: 'home',
          permissionsSummary: {
            readOnly: false,
            notes: '读写本地笔记列表',
          },
        },
        actions: ['refresh'],
        async describeUi(screenId, _params, callCtx) {
          if (callCtx?.signal?.aborted) throw new Error('aborted')
          return {
            version: 1,
            screenId: screenId || 'home',
            title: 'Notes & Todo',
            subtitle: '已同步本地笔记',
            refreshable: true,
            nodes: [
              { type: 'text', id: 'intro', content: '欢迎使用 Notes & Todo' },
            ],
          }
        },
        async handleAction(req, callCtx) {
          if (callCtx?.signal?.aborted) throw new Error('aborted')
          if (req.actionId === 'refresh') {
            return {
              kind: 'toast',
              toast: { message: '已刷新', tone: 'success' },
            }
          }
          return { kind: 'noop' }
        },
      },
    })
  },
}
```

> **提示**：如果同一插件还对外暴露 Typert RPC 或认证 `/api/` 路由，只需按 [`examples/dsh-rpc-demo/`](../examples/dsh-rpc-demo/) 注册即可，Host 会把该包的 RPC 端点、HTTP 路由与 `ui <pluginId>/*` 端点归集到同一个「第三方插件授权」开关下统一管理。

---

## 3. 声明式原生 UI Schema v1

所有客户端严格按照 `packages/protocol/src/plugin-declarative-ui.ts` 渲染 `DeclarativeUiDocument`（`version: 1`），绝不渲染原始 HTML 或执行脚本。

### 3.1 页面骨架

```ts
interface DeclarativeUiDocument {
  version: 1
  screenId: string
  title: string
  subtitle?: string
  refreshable?: boolean
  headerActions?: DeclarativeUiActionButtonNode[] // 最多 4 项
  nodes?: DeclarativeUiNode[]
  sections?: DeclarativeUiSectionNode[]
  footerActions?: DeclarativeUiActionButtonNode[] // 最多 4 项
}
```

单文档总节点数上限为 **256**（`MAX_DECLARATIVE_UI_NODES`），最大嵌套深度为 **6**（`MAX_DECLARATIVE_UI_DEPTH`）。当 `refreshable === false` 时，客户端必须隐藏或禁用刷新入口。

### 3.2 15 种标准原语 + `unknown` 安全降级

| 分类 | `type` | 说明 |
| --- | --- | --- |
| 展示类（9） | `text` | 纯文本段落，支持 `tone`（`default`/`muted`/`accent`/`success`/`warning`/`danger`）与 `size`（`sm`/`md`/`lg`） |
| | `markdown` | 受控文本/轻量 Markdown 展示，严禁 HTML/脚本注入 |
| | `badge` | 状态标签（`label`、`tone`） |
| | `metric` | 指标卡片（`label`、`value`、`delta?`、`hint?`、`tone?`） |
| | `key-value` | 键值对列表（`items: [{ key, value, monospace? }]`） |
| | `banner` | 提示横幅（`variant: info \| warning \| error \| success`、`title?`、`message`、`action?`） |
| | `progress` | 进度条（`label?`、`value`、`max?`、`hint?`） |
| | `empty-state` | 空状态占位（`title`、`description?`、`action?`） |
| | `divider` | 分隔线（可选 `label`） |
| 容器/集合（4） | `section` | 分组容器（`title?`、`subtitle?`、`children`） |
| | `card` | 卡片容器（`title?`、`subtitle?`、`children`） |
| | `list` | 列表（`items: [{ id, title, subtitle?, trailingText?, badge?, action?, disabled? }]`、`emptyText?`） |
| | `tabs` | 标签页（最多 8 个 tab，每个含 `id`、`label`、`children`） |
| 交互/表单（2） | `action-button` | 动作按钮（`label`、`actionId`、`variant: primary \| secondary \| danger`、`payload?`、`confirm?`、`disabled?`） |
| | `form` | 表单容器（`formId`、`submitActionId`、可选受控 `payload?` 用于绑定资源上下文如 `{ id }`、`fields` 最多 32 项且 `name` 唯一，支持 `text`、`textarea`、`number`、`select`、`toggle` 及 `required`/`disabled`/`minLength`/`maxLength`/`min`/`max` 校验；`select` 无默认值时默认选中首个非禁用选项；提交时所有端统一产出扁平对象 `{ ...sanitizedFields, ...(form.payload ?? {}) }`，禁用字段不参与校验与提交，空可选数值字段省略，`form.payload` 优先级最高以防用户输入覆盖绑定资源 ID） |
| 向前兼容（1） | `unknown` | 客户端遇到未知但合法的 slug 节点类型时自动安全降级为 `{ type: 'unknown', originalType, fallbackText? }`，避免整页崩溃；已知节点类型若字段非法则 fail-closed 拒绝 |

### 3.3 6 种 `PluginUiActionResult` 动作返回

`handleAction`（对应 RPC `plugin.ui.action`）必须返回以下 6 种结果之一：

1. `document`：整页替换为新的 `DeclarativeUiDocument`（可选 `toast`）。
2. `patch`：局部更新当前页面的 `title`、`subtitle`、`headerActions`、`nodes`、`sections` 或 `footerActions`（可选 `toast`）。
3. `navigate`：压栈或替换跳转到 `screenId`（可带 `params` 与 `replace: true`）。
4. `toast`：仅展示短提示 `{ message, tone? }`。
5. `open-harness-session`：引导客户端打开一个经过校验的 Harness / CodeX / ACP 会话（`sessionId`）。
6. `noop`：无视图变更（可选 `toast`）。

---

## 4. 安全红线与生命周期约定

所有接入方（Host 插件、桥接层、客户端）必须共同遵守以下不可妥协的红线：

1. **Host 本地 fail-closed 精确快照授权，严禁远端提权**
   - 新发现插件默认状态为 `disabled-on-host`，拒绝一切 `plugin.ui.describe` 与 `plugin.ui.action`（返回 `PLUGIN_UNAUTHORIZED`）。
   - `ui <pluginId>/describe` 与 `ui <pluginId>/action/<actionId>` 必须通过 `remoteRpcPluginGrants` 的 `(packageName, endpoint)` 精确快照授权，**不可**通过手动 `remoteRpcAllowlist` 绕过。
   - 插件升级后新增的 `declaredActions` 未在既有授权快照中时必须 fail-closed 拒绝，直到 Host 管理员在本地重新确认授权；未在 `declaredActions` 中声明的 `actionId` 始终拒绝。
   - 远端 RPC 绝不暴露任何开启/关闭第三方插件授权的接口；客户端对非 `ready` 插件仅展示只读状态与权限摘要，不提供远程开启按钮。
2. **真实包名归属与防劫持**
   - Host 必须通过 Cordis fiber + Loader 验证插件真实 `packageName`，拒绝伪造 fiber、内置包、保留 `pluginId` 及跨包 `pluginId` 冲突。
3. **零凭证与零宿主机路径泄露**
   - `PluginManifest`、`permissionsSummary`、错误消息与声明式 UI 文本严禁回显 Bearer token、API key、cookie 或宿主机本地绝对路径（如 `/Users/...`、`C:\...`、`file://`）。
   - 严禁承载任何可执行脚本、HTML 注入（`<script`、`<iframe>`、`javascript:`、内联事件属性）或原型污染键（`__proto__`、`constructor`、`prototype`）。
4. **写操作禁重放与防重入**
   - `plugin.ui.action` 属于非幂等写操作：客户端实施单飞锁（`MUTATION_IN_FLIGHT`），**绝不在超时、网络抖动、断连或切主机时静默重放**。
5. **连接代次隔离与断连/撤权即时中止**
   - 客户端在每次 `await` 前后校验连接代次（`generation`）与 `AbortSignal`；断连、关闭插件视图或切换 Host 时立即丢弃旧结果并清理表单/导航/确认框状态（`CONNECTION_STALE` / `ABORTED`），Host 侧同时触发 `AbortController` 中止在途插件调用。
   - 插件在 Host 本地被停用、卸载或撤销授权时，在途调用也会立即被中止并拒绝。
