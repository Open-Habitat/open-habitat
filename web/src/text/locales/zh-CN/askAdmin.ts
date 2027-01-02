import { locale } from "../../../i18n";
import { askAdminText } from "../../askAdmin";

export default locale("zh-CN", askAdminText, {
  line: (failed) =>
    failed ? "Microsoft是否要求管理员批准？" : "Microsoft是否要求管理员批准？",
  take: "让智能体处理",
  showMessage: "显示消息",
  showMessageThem: "显示给对方的消息",
  messageTitle: "给管理员的消息",
  messageIntro:
    "你好，\n\n请批准我们组织使用的Open Habitat Microsoft 365应用。可以通过下面的链接批准吗？",
  messageLevel: (levelName) => `级别是${levelName}。`,
  messageAppId: (clientId) => `应用ID是${clientId}。`,
  messageThanks: "谢谢。",
  notSent: "Habitat不会自行发送这条消息。",
  afterCopied: "请把消息发送给管理员。管理员批准后，请重新连接账号。",
  adminQuestion: "你就是管理员吗？",
  adminLink: "打开批准页面",
  backToCode: "返回代码",
  restart: "重新开始",
  close: "关闭",
  done: "完成",
  cancelFailed: "无法取消登录，因此没有交给智能体。请重试。",
  workspaceError:
    "无法打开新对话，因为无法访问工作区。请重试，或在“工作区”中新建工作区。",
  conversationError:
    "无法打开对话。重试前请检查工作区中的对话和智能体的登录状态。",
  sendError: "对话已打开，但无法确认任务是否已送达。重试前请检查对话。",
  unavailable: "目前没有可用的智能体。",
  allows: {
    full: "智能体可以读取和编辑邮件、日历、联系人和文件，读取Teams消息，并以你的名义发送邮件或Teams消息。每次发送前都会先征得你的许可；更改日历仍会发送邀请，文件也可以共享。",
    nosend:
      "智能体可以读取和编辑邮件、日历、联系人和文件，读取Teams消息并撰写邮件草稿，但不能发送邮件或Teams消息。更改日历仍会发送邀请，文件也可以共享。",
    drafts:
      "智能体可以读取邮件、Teams消息、日历、联系人和文件，整理邮件并撰写邮件草稿。不会从账号发出任何内容：没有邮件、Teams消息、日历邀请或共享链接。",
    read: "智能体可以读取邮件、Teams消息、日历、联系人和文件，但不能更改或发送任何内容。",
  },
  unverified:
    "当Microsoft尚未验证应用发布者的身份时，会显示“Unverified”。它并不表示应用是否安全。批准前，请检查消息中的应用ID是否与链接中的client_id一致，或向站点运维人员确认该应用；如果ID或请求的权限与所选级别不符，请停止。批准后，Microsoft的页面可能会警告网络钓鱼并显示“This is not the right page.”。这是此类重定向后的正常现象。请关闭该页面，不要分享其地址。",
  task: (levelName, conversation) =>
    conversation
      ? `请完成我工作账号的连接。我尝试了${levelName}级别，但Microsoft要求管理员批准。账号连接成功后，请告诉对话${conversation}。`
      : `请完成我工作账号的连接。我尝试了${levelName}级别，但Microsoft要求管理员批准。`,
});
