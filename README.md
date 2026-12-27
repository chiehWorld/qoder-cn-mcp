# Qoder CN MCP

在 Codex、Antigravity 等支持 stdio MCP 的客户端里用自然语言调用 Qoder 国内版。这个非官方 MCP 服务通过 stdio 接收请求，再用 ACP 启动本机 Qoder CLI CN。无需打开 Qoder Desktop，也不监听网络端口。

> 试试在客户端中说“请调用 Qoder，计算 43 × 17，只返回结果，然后关闭任务。”预期回复为 731。

## 安装与连接

以下步骤适用于 Windows PowerShell。准备 Git、Node.js 22.12+、npm、可用的 Qoder 国内版账号，以及 Codex CLI 或 Antigravity。安装位置需要可写。

```powershell
git clone https://github.com/chiehWorld/qoder-cn-mcp.git
cd qoder-cn-mcp
npm.cmd ci --ignore-scripts
npm.cmd test
.\node_modules\.bin\qodercn.cmd login
```

完成浏览器登录后再注册服务。

### Codex

```powershell
codex mcp add qoder_cn -- (Get-Command node.exe).Source (Resolve-Path .\bridge.mjs).Path
codex mcp get qoder_cn
```

重新启动 Codex，询问“请用 Qoder MCP 查看当前模型和可用推理档位”。

### Antigravity

编辑全局 MCP 配置文件 `~/.gemini/config/mcp_config.json`（Windows 路径通常为 `C:\Users\<用户名>\.gemini\config\mcp_config.json`），在 `mcpServers` 中添加 `qoder_cn`（注意将路径替换为你本机的实际绝对路径）：

```json
{
  "mcpServers": {
    "qoder_cn": {
      "command": "C:\\Program Files\\nodejs\\node.exe",
      "args": [
        "C:\\path\\to\\qoder-cn-mcp\\bridge.mjs"
      ]
    }
  }
}
```

保存后重启 Antigravity，或在 **Additional Options (...) > MCP Servers** 中刷新并确认 9 个 `qoder_*` 工具已加载，再询问“请用 Qoder MCP 查看当前模型和可用推理档位”。

其他支持 stdio 的 MCP 客户端可以把 Node 可执行文件设为 command，把 `bridge.mjs` 的绝对路径作为唯一参数。

## 用自然语言控制

| 对客户端说 | 作用 |
| --- | --- |
| 列出我的 Qoder 模型，查一下 Qwen4-Max 有哪些推理档位 | 查询当前账号的实际能力 |
| 把 Qoder 默认模型设为 Qwen4-Max，推理强度设为 high | 验证后保存，影响之后的新任务 |
| 这一次用 low，让 Qoder 为下列函数设计边界测试 | 单次覆盖，保留默认值 |
| 仅本次让 Qoder 用完整权限运行项目测试，完成后关闭任务 | 给这次 `qoder_run` 传入 `permissionMode: "full"`，完成后调用 `qoder_cancel` |
| 查看 Qoder 默认权限，再查刚才任务的实际权限 | 分别调用 `qoder_get_config` 和 `qoder_status` |
| 接着让它把测试改写成表格 | 延续同一个任务的上下文 |
| 关闭刚才的任务，恢复 Qoder 桥接服务默认值 | 释放会话并清除自定义设置 |

模型名和档位以当前账号查询结果为准。指定值与 ACP 回报不符时，服务会在发送提示词前报错。切换模型时如果旧档位不受支持，可以同时清除推理强度。

## 工具参考

| 工具 | 参数和行为 |
| --- | --- |
| `qoder_list_models` | 可选 `model`，返回模型列表和所选模型的推理档位 |
| `qoder_get_config` | 返回保存的配置和 CLI 实际采用的设置 |
| `qoder_set_config` | 部分更新 `model`、`reasoningEffort`、`permissionMode`、`maxConcurrent`、`timeoutSeconds` |
| `qoder_reset_config` | 恢复受限权限、CLI 默认模型及推理设置、4 个并发、600 秒超时 |
| `qoder_run` | 必填 `prompt`，可选 `model`、`reasoningEffort`、`permissionMode`，返回任务 `id` |
| `qoder_status` | 按 `id` 查看状态和 `canContinue` |
| `qoder_result` | 按 `id` 读取最新一轮文本，可用 `waitSeconds` 等待 0–20 秒 |
| `qoder_continue` | 用 `id` 和 `prompt` 续聊，会替换上一轮结果 |
| `qoder_cancel` | 按 `id` 停止任务或关闭已完成的会话 |

默认值保存在项目目录的 `config.json`。模型或推理强度传入 `null` 表示使用 CLI 默认值。并发范围为 1–8，每轮超时范围为 10–3600 秒。并发上限按服务进程计算，已完成但可续聊的任务也占用名额。空闲 30 分钟后会话关闭，重启服务后任务 ID 失效。

## 数据与权限

默认使用 `restricted`，旧版配置也适用。建议只在明确授权的任务中临时提高权限。例如，调用 `qoder_run` 时传入以下参数。

```json
{"prompt":"在当前临时目录创建一个测试文件 permission-test.txt，内容为 OK。","permissionMode":"full"}
```

| `permissionMode` | CLI 启动参数值 | 行为 |
| --- | --- | --- |
| `restricted` | `default` | 使用 CLI 默认规则，桥接服务拒绝需要额外确认的操作 |
| `accept_edits` | `accept_edits` | CLI 自动接受允许的编辑，桥接服务拒绝其余审批请求 |
| `auto` | `auto` | 由 CLI 自动判断，仍需确认时桥接服务拒绝 |
| `full` | `bypass_permissions` | CLI 跳过常规审批，桥接服务只对当前任务的额外请求选择本次允许，缺少该选项时拒绝 |

**完整权限会允许 Qoder 无需逐次确认就执行命令、修改或删除文件、访问网络。** 仅对可信任务启用。能调用此服务的客户端也能请求完整权限，请只连接可信客户端。

- `qoder_run` 的覆盖值随任务 ID 生效，包括同一 ID 的 `qoder_continue`。用 `qoder_cancel` 关闭任务，后续新任务沿用保存的默认值。
- 仅在明确需要持久修改时调用 `qoder_set_config`。传入 `{"permissionMode":"restricted"}` 可单独恢复受限默认值。修改或重置默认值不会撤销已打开任务的权限。
- `qoder_status` 和 `qoder_result` 中的 `permissionMode` 是请求值。会话建立后，`actual.permissionMode` 是已核验的模式，`actual.acpMode` 是 CLI 返回的标识。完整权限对应 `yolo`。握手时模式缺失或不一致会在发送提示词前报错。
- 提示词会交给 Qoder 处理，可能消耗账号额度。请先移除密钥和未获授权的内容。
- 每个任务在 `work/<id>/` 中启动，不会自动挂载当前工作区项目。独立目录不提供操作系统级隔离。CLI 仍以当前用户身份运行。
- 任务文件可能留在磁盘。确认无需保留后再自行清理。工作目录和本机配置已加入 Git 忽略列表。

## 验证与排错

- `npm test` 离线验证 MCP 握手、九个工具的注册、权限模式及会话隔离。登录后运行 `npm run smoke` 可实际发送两轮测试消息，会使用账号额度。
- 如果提示未登录，请在本项目目录重新执行安装步骤中的 login 命令。桌面端登录可能无法直接复用。
- 如果只看到旧工具，请检查 Codex 的 `codex mcp get qoder_cn` 或 Antigravity 的 `~/.gemini/config/mcp_config.json` 中配置的 `bridge.mjs` 路径是否指向最新仓库，然后重启客户端。
- 如需移除注册，Codex 执行 `codex mcp remove qoder_cn`，Antigravity 则从 `~/.gemini/config/mcp_config.json` 中删除 `qoder_cn` 条目。本地文件和 CLI 登录状态会保留。

本项目固定使用 Qoder CLI CN 1.2.1 的 npm 包运行入口。升级依赖后请重新执行两项测试。参阅 [Qoder CN 安装指南](https://docs.qoder.cn/cli/installation) 和 [ACP 文档](https://docs.qoder.cn/cli/acp)。
