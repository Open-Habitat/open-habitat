import { locale } from "../../../i18n";
import { refusalsText } from "../../refusals";

export default locale("zh-CN", refusalsText, {
  capacity: "同时工作的对话已过多。请等待某一轮结束，或停止其中一个对话。",
  historyDamaged:
    "对话的历史记录文件中有一行已损坏，因此Habitat不会显示历史记录，也不会在此基础上启动智能体。文件原样保留在你主目录的.pi/agent/sessions文件夹中；请在新对话中继续，或在另一个对话中让智能体检查该文件。",
  quotaFull:
    "你的存储空间已满，无法将不完整的历史记录行另行保存。请自行在“设置 › 存储空间”中释放空间（清空回收站，或删除一个工作区，再从回收站中将其删除），然后重试。",
  storageFull:
    "服务器的磁盘已满，无法将不完整的历史记录行另行保存。请自行在“设置 › 存储空间”中释放空间（清空回收站，或删除一个工作区，再从回收站中将其删除），然后重试。",
  writerPresent: "另一个Pi正在写入此对话，例如在终端中。",
  readOnlyStart: "此对话不是从浏览器开始的，因此为只读。",
  sourceUnavailable: "暂时无法读取Pi的安装或历史记录。",
  startFailed: "Pi在启动过程中停止了。",
  startUnknown: "Habitat无法确认此对话没有正在别处写入。",
  startWorkspaceGone:
    "找不到此对话的工作区，或者该工作区正在删除。智能体没有在别处启动。",
  startWorkspaceChanged:
    "此对话的工作区现在与对话开始时不是同一个文件夹。智能体未启动。",
  startNoHistory: "此对话没有可用于重新启动智能体的历史记录。",
  undeliveredMessages:
    "对话中有一条消息正在等待智能体启动，关闭后会丢失。请重试启动或撤回消息，然后再关闭对话。",
  notEmpty: "对话中已有轮次，因此会将其归档，而不是删除。",
  conversationBusy: "智能体正在启动或工作。请等待它空闲或停止。",
  noNativeHistory: "对话没有可归档的历史记录。请直接关闭对话。",
  cloneRunning: "正在导入或准备GitHub代码仓库。请等待完成后重试。",
  checkoutCheck: "正在检查GitHub工作副本。请稍后重试。",
  worktreeCreate: "正在创建另一个工作树智能体。请等待完成后重试。",
  worktreeCleanup: "正在清理工作树。请等待完成后重试。",
  deletionRunning: "正在删除或恢复工作区。请等待完成后重试。",
  archiveRunning: "正在归档或恢复对话。请稍后重试。",
  settingsRunning: "正在创建工作区或更改其设置。请稍后重试。",
  identityRunning: "正在保存Git作者信息。请稍后重试。",
  publishRunning: "正在将工作区发布到GitHub。请等待完成后重试。",
  disconnectRunning: "正在断开GitHub连接。请稍后重试。",
  busy: "刚才正在进行另一项更改。请重试。",
  writerConflict: "智能体正在别处写入此对话，例如在终端中。",
  changed: "状态已在别处更改。请刷新后重试。",
  workspaceMissing: "找不到该工作区。",
  workspaceModelUnavailable:
    "工作区的默认模型不可用。请在工作区的“模型”图块中更改或清除选择。",
  rule: {
    off: "本站规则已暂停此功能。",
    unread: "无法读取本站规则，因此AI模型已暂停使用。请联系管理员。",
    model: (name) =>
      name ? `本站规则已暂停使用${name}。` : "本站规则已暂停使用此模型。",
    ownKey: "本站规则已暂停使用个人API密钥。",
    use: (name) => `你可以使用${name}新建对话。`,
    shared:
      "本站规则已暂停使用共享对话的模型。请在普通对话中继续，或联系管理员。",
    none: "没有其他可用的模型。请在“设置 › AI”中连接允许的服务，或联系管理员。",
  },
  workspaceExists: "已存在同名工作区。",
  workspaceUncertain: "无法可靠地读取工作区的状态。",
  readOnly: "历史记录为只读。",
  replyTargetGone:
    "你回复的消息已不在此对话中。请不带引用发送，或选择其他消息。",
  worktreeBase:
    "工作区没有可用于创建工作树的分支（HEAD处于分离状态，或尚无提交）。",
  worktreeUnavailable: "未能创建工作树和分支。请检查工作区的Git状态。",
  session: "登录会话不允许此更改。请重新加载页面或重新登录。",
  wait: "服务器要求稍等片刻。",
  refused: "服务器未接受此更改。",
  reverted: "更改未保存。已恢复到之前的状态。",
});
