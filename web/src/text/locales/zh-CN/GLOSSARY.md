# 简体中文界面用语 / Simplified Chinese interface glossary

Translate meaning from US English with Finnish beside it. Write for someone using an AI tool in mainland China. Prefer familiar terms, short actionable sentences and clear consequences. Use `你` when needed, not `您` by default; omit the subject when clear. Do not make a warning sound more certain or more reassuring than the original. Use a verb for a button, a noun for a section, and a complete sentence for instructions and feedback.

| Concept | Preferred wording | Distinction |
|---|---|---|
| Agent / assistant | 智能体 / 助手 | 智能体 for the product entity; not 代理 or 机器人. Network proxy is 代理. |
| Worker / named helper | 工作智能体 / 协助智能体 | A named helper is not a generic 助手. Parent agent: 主智能体. |
| Workspace / project / folder | 工作区 / 项目 / 文件夹 | Directory in a technical context: 目录. |
| Conversation / message / reply | 对话 / 消息 / 回复 | The sign-in session is 登录会话, not 对话. A session of an external tool can be 会话. |
| New conversation / composer / draft | 新建对话 / 消息输入框 / 草稿 | 写消息 for the action or prompt. |
| Turn / your turn / agent running | 轮次 / 轮到你 / 正在运行 | For a complete turn of work, 一轮 or 本轮 often reads better. |
| Quiet / Outputs / agent instructions | 闲置 / 产出 / 智能体指令 | Use these exact section names when pointing someone to them. |
| Waiting for you / question / answer | 等待你回应 / 问题 / 回答 | Distinguish an answer from approving an action. |
| Thinking / reasoning / response | 正在思考 / 推理 / 回复 | Reasoning effort: 推理强度. |
| Tool / tool call / skill / extension | 工具 / 工具调用 / 技能 / 扩展 | MCP server: MCP 服务器. |
| Model / provider / context window | 模型 / 模型提供商 / 上下文窗口 | Token counts: token (e.g. `120 个 token`), not 令牌; auth token: 令牌. |
| Queue / outbox / to send / sent | 队列 / 发件箱 / 待发送 / 已发送 | 排队 for the action; not sent: 未发送, uncertain delivery: 无法确认是否已发送. |
| Send / retry / stop / cancel | 发送 / 重试 / 停止 / 取消 | Do not say 暂停 when stopping an agent, or 停止 when only closing a UI. |
| Attach / upload / download / paste | 添加附件 / 上传 / 下载 / 粘贴 | Attachment: 附件. |
| Sidebar / pane / tab / menu | 侧栏 / 面板 / 标签页 / 菜单 | Browser tab: 浏览器标签页 when needed; chip: 标签 if it needs a name. |
| Settings / appearance / interface language | 设置 / 外观 / 界面语言 | System (a preference choice): 跟随系统; default: 默认. |
| Light / dark theme / contrast | 浅色 / 深色 / 对比度 | Theme: 主题. |
| Sign in / sign out / account / identity | 登录 / 退出登录 / 账号 / 身份 | Account name is 账号名; username for a system user is 用户名. |
| Host / server / connection / device | 主机 / 服务器 / 连接 / 设备 | Host as a verb: 托管. Distinguish this device from the server. |
| Storage quota / numeric limit | 存储限额 / 上限 | Refer to a user's quota as 限额, not a generic control maximum. |
| Browser / server browser / terminal / editor | 浏览器 / 服务器浏览器 / 终端 / 编辑器 | Shell: Shell (name) or 命令行 (generic activity), not a physical shell. |
| Link (noun) / invite / share | 链接 / 邀请 / 共享 | Link an account: 关联. Share a link: 分享链接. |
| Owner / participant / administrator | 所有者 / 参与者 / 管理员 | Shared access: 共享访问权限. Read-only: 只读. |
| Allow / deny / permission / full access | 允许 / 拒绝 / 权限 / 完全访问权限 | Approval as a noun: 批准; confirmation: 确认. Preserve who can act and under whose account. |
| Create / add / save / rename | 新建 / 添加 / 保存 / 重命名 | Use 创建 in full sentences where idiomatic. |
| Remove / delete / archive / restore | 移除 / 删除 / 归档 / 恢复 | Removing from a list or device does not delete data. State if irreversible. |
| Model fallback / language fallback | 备用模型 / 回退语言 | Switching to a fallback model is 切换到备用模型. |
| Repository / clone / branch / commit | 代码仓库 / 克隆 / 分支 / 提交 | GitHub pull request: 拉取请求; Git operation names in prose may be translated, literal commands stay exact. |
| Profile / run / task / schedule | 配置档 / 运行 / 任务 / 计划 | A named executable profile is 配置档; personal profile is 个人资料. Use 运行记录 for a run as a record. |
| Explain mode / example / onboarding | 说明模式 / 示例 / 入门设置 | A sign-in or setup prompt should say what to do next, not explain the implementation. |
| Beta / experimental | Beta / 实验功能 | Keep the Beta badge as `Beta`; describe the status in Chinese. |
| Voice input / dictation / recording | 语音输入 / 听写 / 录音 | Distinguish recording, transcription (转写) and send. |
| Offline / reconnect / refresh / reload | 离线 / 重新连接 / 刷新 / 重新加载 | Not connected and not signed in are different states. |
| File / size / time | 文件 / 大小 / 时间 | Prefer 秒、分钟、小时、天 for duration; keep standardized technical units (B, KB, MB, GB, ms) if the UI needs them. Use classifier with counts if appropriate. |

- Preserve Open Habitat, Pi, GitHub, Git, model/vendor names, MCP, OAuth, SSH, API, literal command names, filenames, keyboard legends, route slugs, paths, flags, and identifiers exactly. Translate the sentence around them. Keep code markup and placeholders. Do not translate macOS/Windows key names, model URLs, or user content returned by a function. Do distinguish “Open Habitat” from a verb meaning “open”.
- Use `，。！？：；（）“”` in Chinese prose; use `、` for a short enumeration and `…` for a progress label or intentional truncation. No ASCII space after Chinese punctuation or next to Chinese brackets. The browser spaces adjacent Han and Latin where supported; don't pad Chinese text with hand-inserted spaces. Preserve whitespace that is part of an identifier, key sequence, format string, or structural layout. Keep Western punctuation inside literal syntax. Use short labels without final punctuation.
- Keep the TypeScript function signature, branch behavior, JSX slots, value formatting and return type; translate only the product wording. Chinese doesn't inflect plural nouns. Keep plurals or conditionals that distinguish states (zero, disabled, etc.). Add a measure word when natural, and don't introduce a fixed date or number format where the source uses locale-aware formatting.
- Keep the tone consistent: `无法…` for a limitation, `未能…` or `…失败` when an attempt failed, `正在…` for actual ongoing work, `还没有…` for an empty state. A destructive prompt names the affected object and scope. A permission prompt states what access is granted, to whom, and whether it applies to the agent, browser, or system account.
- A bare `返回` is the Back button: it leaves a view and changes nothing. An action that moves the conversation or its files to an earlier point is `回到此处`, also in its confirmation, its errors and any combined button (`停止并回到此处`).
- A button that stops, removes or restores something names it, even where the English leaves it out: `停止后台任务并重新加载`, `停止并恢复文件`. `停止任务` alone does not say which work ends.
- A name of a setting or a section must not read as a command or a sentence: `智能体提供的文件`, not `提供文件`; `随新版本更新的共享`, not `共享随新版本更新`.
- `有效` means valid (a link, a sign-in, a key). Something merely present or in force now, such as an active notice, is `当前`; a member who has joined is `已加入`.
