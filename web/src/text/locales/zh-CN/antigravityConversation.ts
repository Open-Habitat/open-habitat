import { locale } from "../../../i18n";
import { antigravityText } from "../../antigravityConversation";

export default locale("zh-CN", antigravityText, {
  title: "Antigravity",
  signInSettings: "打开Antigravity登录设置",
  runtime: "智能体",
  start: "使用Antigravity开始",
  opening: "正在打开Antigravity对话…",
  list: "Antigravity对话",
  back: "返回工作区",
  openAgain: "重新加载历史记录",
  working: "Antigravity正在工作",
  waiting: "Antigravity正在等待你授权",
  cancelling: "正在停止…",
  idle: "等待你的消息",
  allowOnce: "允许一次",
  approval: "此权限仅适用于本次请求。",
  approvalUnavailable: "无法在此视图中批准该请求。",
  model: "模型",
  thinking: "推理强度",
  tool: "工具",
  toolPending: "等待中",
  toolWorking: "正在运行",
  toolDone: "已完成",
  toolFailed: "失败",
  historyLimited: "此处仅显示部分Antigravity历史记录。",
  offline: "连接已断开。请先重新加载历史记录，再发送下一条消息。",
  sendUnknown:
    "Habitat无法确认Antigravity是否收到了你的消息。请先查看历史记录，再决定是否重新发送。",
  createUnknown:
    "Habitat无法确认对话是否已打开。请先查看工作区的Antigravity对话，再决定是否新建。",
  errors: {
    acp_missing:
      "服务器上没有Antigravity。请安装Google的agy，在守护进程的OPEN_HABITAT_AGY中设置其绝对路径，然后重启守护进程。",
    acp_signed_out: "Antigravity未登录。",
    acp_session_missing: "Antigravity找不到此对话。系统没有新建对话来代替它。",
    capability_off:
      "服务器规则已暂停Antigravity。正在进行的轮次可以完成，但无法开始新的轮次。对话会保留。",
    acp_unavailable: "Antigravity未按预期响应。",
    acp_incompatible: "此版本的Antigravity不提供Habitat所需的对话历史记录。",
    acp_workspace: "无法打开此对话的工作区。",
    acp_interrupted:
      "Antigravity的连接已断开，或本轮已超时。你的消息没有重新发送。",
    acp_cancelled: "本轮已停止。",
    acp_turn_limited: "Antigravity在本轮正常完成前就停止了。",
    acp_stale_view: "此视图已过时。请先重新加载历史记录再继续。",
    acp_stale_permission: "此权限请求已失效，或无法选择该回应。",
    acp_busy:
      "Antigravity现在无法执行该操作。请等待本轮结束，或关闭另一个智能体以腾出名额。",
    acp_attachments:
      "Antigravity仅接受其支持的图片和文本文件（总计不超过4 MB，每个文本文件不超过128 KB）。",
    invalid_request:
      "请发送普通消息（不超过8 KB）。Antigravity对话中无法使用命令。",
    resource_not_found: "此Antigravity对话不可用。请检查实验功能的设置。",
  },
});
