# 第三方插件声明式原生 UI 示例（Notes & Todo）

一个**零 Remote 私有依赖、零宿主硬编码**的独立第三方 DSH 插件示例。插件通过公开契约符号 `Symbol.for('dsh.remote.plugin.v1')` 声明原生 UI 与交互动作，由 DSH Remote Host 自动发现，并在统一的「第三方插件授权」设置页中按包名精确快照授权后，即可在 Android / iOS / HarmonyOS / PC Client Mode 四个客户端原生运行。

## 声明的 UI 能力与动作

| 授权端点 | 说明 |
| --- | --- |
| `ui dsh-notes/describe` | 渲染首页（`home`）与编辑页（`edit`） |
| `ui dsh-notes/action/create` | 新建笔记 / 待办事项 |
| `ui dsh-notes/action/toggle` | 切换待办完成状态 |
| `ui dsh-notes/action/edit` | 跳转到编辑子页（携带 `params: { id }`） |
| `ui dsh-notes/action/save` | 按表单显式绑定的 `payload.id` 保存编辑结果（无全局共享编辑态，支持多设备并发编辑；缺失 `id` 时 fail-closed 拒绝） |
| `ui dsh-notes/action/delete` | 二次确认后按显式 `payload.id` 删除条目（缺失 `id` 时 fail-closed 拒绝） |
| `ui dsh-notes/action/refresh` | 刷新当前视图或返回首页 |

## 在 Host 上验证

1. 安装示例插件并按宿主提示重启：
   ```sh
   dsh plugin --profile desktop add -w "file:$PWD"
   ```
2. 确认插件已加载。此时插件处于 **fail-closed（未授权）** 状态，远端应用中心仅展示只读状态卡片，拒绝一切 `plugin.ui.describe` / `plugin.ui.action`。
3. 打开 **Remote 设置 → 第三方插件授权**，点击刷新，可以看到 `dsh-notes-plugin` 及其声明的 `ui dsh-notes/*` 端点，开关默认关闭。
4. 在 Host 本地开启授权开关后，即可在远端客户端的统一应用中心中打开 **Notes & Todo**，执行新增、切换完成、编辑保存与删除确认。
5. 若后续插件升级并新增了 `declaredActions`，旧授权快照不会自动放行新增动作，Host 设置页会提示更新授权。
6. 关闭授权开关会立即撤销全部 `ui dsh-notes/*` 授权并中止在途请求。验证完毕后可在插件管理中卸载本示例。
