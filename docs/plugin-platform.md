# 通用第三方插件平台开发指南（`plugin.platform.v1`）

本文面向希望将第三方 DSH 插件以**零改动或最小增量**接入 DSH Remote 移动与桌面生态（PC Client Mode、Android、iOS、HarmonyOS）的开发者，说明整体架构、接入方式、声明式原生 UI Schema v1 以及必须遵守的安全红线与生命周期约定。

完整的线协议与字段边界约束见 [Remote Protocol v1 — `plugin.platform.v1`](protocol.md#universal-third-party-plugin-platform-pluginplatformv1)。

---

## 1. 架构概览

DSH Remote 的通用第三方插件平台由四层组成：

1. **Host 侧自动发现与本地授权（`packages/plugin/src/plugin-platform/`）**
   - `PluginPlatformRegistry` 在 Host 本地监听 Cordis 服务与 `webServer` 路由注册，自动发现并校验第三方插件元数据（`PluginManifest`）。
   - 所有新发现的第三方插件默认处于 **fail-closed** 状态（`status: 'disabled-on-host'`）。只有在 Host 本地设置界面显式授权后，才会进入 `ready` 状态。
   - Host 在已认证 Noise 通道的 `harness.transport.describe` 响应中宣告能力 `plugin.platform.v1` 并附带只读 `pluginCatalog` 摘要；未升级的旧版 Host 不会宣告该能力，客户端静默降级、不发起任何 `plugin.platform.v1` RPC。
2. **端到端加密受控 RPC 桥（`PluginPlatformBridge`）**
   - 所有远程请求必须经过已认证的 Noise 加密通道，经由 4 个受控 RPC 方法转发：
     - `plugin.catalog.list`：查询插件目录及只读状态/权限摘要。
     - `plugin.ui.describe`：获取某个 `ready` 插件指定页面的 `DeclarativeUiDocument`。
     - `plugin.ui.action`：执行页面交互或表单提交，返回 6 种受控 `PluginUiActionResult` 之一。
     - `plugin.rpc.call`：对声明了 `plugin.rpc.v1` 且匹配本地 loopback 路由白名单的插件发起受控 JSON API 调用（`GET`/`POST`/`PUT`/`DELETE`）。
3. **跨端共享协议与客户端内核（`packages/protocol`、`packages/client-core`）**
   - `packages/protocol` 提供严格的 Zod schema、节点数/嵌套深度限制、原型污染与危险脚本拦截，以及未知节点向 `unknown` 的安全降级。
   - `packages/client-core` 提供 `PluginPlatformClient`、表单初始化与校验工具、以及状态分组排序逻辑，强制执行连接代次隔离（`CONNECTION_STALE`）、断连中止（`ABORTED`）与写操作单飞防重入（`MUTATION_IN_FLIGHT`）。
4. **多端统一应用中心与纯原生渲染**
   - **Android / iOS（`packages/app-core`）**：统一「应用中心」入口与 React Native 原生声明式渲染器。
   - **HarmonyOS（`apps/harmony`）**：纯 ArkUI 原生应用中心（`AppCenterPage.ets`）与声明式渲染页（`DeclarativePluginPage.ets`），零 WebView。
   - **PC Client Mode（`packages/plugin/src/client/plugin-platform.ts`）**：基于 `React.createElement` 的纯 DOM 文本安全渲染器，零 HTML 注入。

---

## 2. 第三方 DSH 插件零改动接入指南

Host 的 `PluginPlatformRegistry` 支持两种自动发现机制，第三方插件无需硬编码依赖 DSH Remote 的内部传输层或远端客户端。

### 方式 A：Cordis 运行时服务贡献（推荐，支持原生声明式 UI）

插件在 Cordis `Context` 中提供任意服务对象，并在其上挂载全局符号 `Symbol.for('ds-harness-remote.pluginContribution.v1')`（导出常量 `REMOTE_PLUGIN_CONTRIBUTION_SYMBOL`），值为符合 `RemotePluginContribution` 接口的对象即可被 Host 自动发现；当插件 fiber 释放时会自动注销。

```ts
import type { Context } from '@deepseek-ai/cordis'

const REMOTE_PLUGIN_CONTRIBUTION_SYMBOL = Symbol.for('ds-harness-remote.pluginContribution.v1')

export function apply(ctx: Context) {
  ctx.provide('acmeNotesRemote', {
    [REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]: {
      manifest: {
        pluginId: 'acme-notes',
        displayName: 'Acme Notes',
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
      async describeUi(screenId, _params, callCtx) {
        if (callCtx.signal.aborted) throw new Error('aborted')
        return {
          version: 1,
          screenId: screenId || 'home',
          title: 'Acme Notes',
          subtitle: '已同步本地笔记',
          refreshable: true,
          nodes: [
            { type: 'text', id: 'intro', content: '欢迎使用 Acme Notes' },
          ],
        }
      },
      async handleAction(req, callCtx) {
        if (callCtx.signal.aborted) throw new Error('aborted')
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
}
```

> **提示**：也可以在宿主直接持有 `PluginPlatformRegistry` 时调用 `registry.register(ctx, contribution)`，其生命周期同样绑定到传入的 Cordis `ctx` fiber。

### 方式 B：`webServer` `prefix` 路由零改动发现（面向已有 HTTP 后端插件）

如果第三方 DSH 插件已经通过 DSH 的 `webServer.register({ kind: 'prefix', path, ... })` 注册了本地 HTTP 路由，Host 侧路由观察器会自动识别以下两类插件：

1. **直接挂接 `remotePlugin` 字段**：在 `webServer.register(...)` 路由对象上附带 `remotePlugin: RemotePluginContribution`，即可同时获得声明式 UI 与受控 HTTP 桥接。
2. **完全零改动自动派生**：即使插件未感知 DSH Remote，只要注册了合法的 `kind: 'prefix'` 路由（且非保留系统前缀），Host 也会基于其路由前缀和允许的 HTTP 方法自动派生只读权限摘要（`permissionsSummary.allowedPathPrefixes`、`allowedMethods`），并以 fail-closed 状态（`disabled-on-host`）展示在 Host 授权列表与远端应用中心中。Host 管理员在本地授权后，客户端即可通过 `plugin.rpc.call` 在白名单前缀内安全调用其 loopback JSON 接口。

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

单文档总节点数上限为 **256**（`MAX_DECLARATIVE_UI_NODES`），最大嵌套深度为 **6**（`MAX_DECLARATIVE_UI_DEPTH`）。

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
| | `form` | 表单容器（`formId`、`submitActionId`、`fields` 最多 32 项且 `name` 唯一，支持 `text`、`textarea`、`number`、`select`、`toggle` 及 `required`/`minLength`/`maxLength`/`min`/`max` 校验） |
| 向前兼容（1） | `unknown` | 客户端遇到未知但合法的 slug 节点类型时自动安全降级为 `{ type: 'unknown', originalType, fallbackText? }`，避免整页崩溃；已知节点类型若字段非法则 fail-closed 拒绝 |

### 3.3 6 种 `PluginUiActionResult` 动作返回

`handleAction`（对应 RPC `plugin.ui.action`）必须返回以下 6 种结果之一：

1. `document`：整页替换为新的 `DeclarativeUiDocument`（可选 `toast`）。
2. `patch`：局部更新当前页面的 `title`、`subtitle`、`headerActions`、`nodes`、`sections` 或 `footerActions`（可选 `toast`）。
3. `navigate`：压栈或替换跳转到 `screenId`（可带 `params` 与 `replace: true`）。
4. `toast`：仅展示短提示 `{ message, tone? }`。
5. `open-harness-session`：引导客户端打开一个经过校验的 Harness / CodeX / ACP 会话（`sessionId`）。
6. `noop`：无视图变更（可选 `toast`）。

### 3.4 最小可运行声明式 UI 示例

```ts
import type { DeclarativeUiDocument, PluginUiActionRequest, PluginUiActionResult } from '@ds-harness-remote/protocol'

const notes: Array<{ id: string; title: string; tag: string }> = [
  { id: 'n1', title: '梳理发布清单', tag: 'work' },
]

export function describeNotesUi(screenId = 'home'): DeclarativeUiDocument {
  return {
    version: 1,
    screenId,
    title: 'Acme Notes',
    subtitle: `共 ${notes.length} 条记录`,
    refreshable: true,
    nodes: [
      {
        type: 'metric',
        id: 'total',
        label: '总笔记数',
        value: String(notes.length),
        tone: 'info',
      },
      {
        type: 'list',
        id: 'notes-list',
        emptyText: '暂无笔记',
        items: notes.map(item => ({
          id: item.id,
          title: item.title,
          badge: { label: item.tag, tone: 'neutral' },
          action: {
            actionId: 'delete-note',
            payload: { id: item.id },
            confirm: {
              title: '删除笔记',
              message: `确定删除「${item.title}」吗？`,
              confirmLabel: '删除',
              destructive: true,
            },
          },
        })),
      },
      {
        type: 'form',
        id: 'create-form',
        formId: 'create-note',
        title: '新建笔记',
        submitLabel: '保存',
        submitActionId: 'create-note',
        fields: [
          { type: 'text', name: 'title', label: '标题', required: true, maxLength: 80 },
          {
            type: 'select',
            name: 'tag',
            label: '分类',
            defaultValue: 'work',
            options: [
              { value: 'work', label: '工作' },
              { value: 'personal', label: '个人' },
            ],
          },
        ],
      },
    ],
  }
}

export function handleNotesAction(req: PluginUiActionRequest): PluginUiActionResult {
  if (req.actionId === 'create-note') {
    const title = typeof req.payload?.title === 'string' ? req.payload.title.trim() : ''
    const tag = typeof req.payload?.tag === 'string' ? req.payload.tag : 'work'
    if (title.length > 0) {
      notes.unshift({ id: `n-${Date.now()}`, title, tag })
    }
    return {
      kind: 'document',
      document: describeNotesUi(req.screenId),
      toast: { message: '已保存笔记', tone: 'success' },
    }
  }
  if (req.actionId === 'delete-note') {
    const id = typeof req.payload?.id === 'string' ? req.payload.id : ''
    const idx = notes.findIndex(item => item.id === id)
    if (idx >= 0) notes.splice(idx, 1)
    return {
      kind: 'document',
      document: describeNotesUi(req.screenId),
      toast: { message: '已删除', tone: 'info' },
    }
  }
  return { kind: 'noop' }
}
```

---

## 4. 安全红线与生命周期约定

所有接入方（Host 插件、桥接层、客户端）必须共同遵守以下不可妥协的红线：

1. **Host 本地 fail-closed 授权，严禁远端提权**
   - 新发现插件默认状态为 `disabled-on-host`，拒绝一切 `plugin.ui.describe`、`plugin.ui.action` 与 `plugin.rpc.call`（返回 `PLUGIN_UNAUTHORIZED`）。
   - 远端 RPC 绝不暴露任何开启/关闭第三方插件授权的接口；客户端对非 `ready` 插件仅展示只读状态说明，不提供远程开启按钮。
2. **Loopback 路由白名单与防 SSRF**
   - `plugin.rpc.call` 仅允许转发到 Host 本地 `127.0.0.1` / `::1` / `localhost` 的已注册前缀内，强制 `redirect: 'manual'` 防止跳转绕过。
   - `path` 必须通过严格正则校验，禁止 `..`、`.`、`//`、`\`、协议前缀、查询串注入及 `%2e`/`%2f`/`%5c`/`%00` 编码穿越。
   - `GET` 请求禁止携带 `body`；请求体上限 `256 KiB`，响应体上限 `1 MiB`，JSON 嵌套深度上限 `12`。
3. **零凭证与零宿主机路径泄露**
   - `PluginManifest`、`permissionsSummary`、错误消息与声明式 UI 文本严禁回显 Bearer token、API key、cookie 或宿主机本地绝对路径（如 `/Users/...`、`C:\...`、`file://`）。
   - 严禁承载任何可执行脚本、HTML 注入（`<script`、`<iframe>`、`javascript:`、内联事件属性）或原型污染键（`__proto__`、`constructor`、`prototype`）。
4. **写操作禁重放与防重入**
   - `plugin.ui.action` 以及 `POST`/`PUT`/`DELETE` 的 `plugin.rpc.call` 属于非幂等写操作：客户端实施单飞锁（`MUTATION_IN_FLIGHT`），**绝不在超时、网络抖动、断连或切主机时静默重放**。
5. **连接代次隔离与断连自动中止**
   - 客户端在每次 `await` 前后校验连接代次（`generation`）与 `AbortSignal`；断连或切换 Host 时立即丢弃旧结果（`CONNECTION_STALE` / `ABORTED`），Host 侧同时触发 `AbortController` 中止在途插件调用。
   - 插件在 Host 本地被停用、卸载或撤销授权时，在途调用也会立即被中止并拒绝。
