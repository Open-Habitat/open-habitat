import { locale } from "../../../i18n";
import { askAdminText } from "../../askAdmin";

export default locale("zh-CN", askAdminText, {
  line: (failed) =>
    failed ? "Microsoft是否要求管理员批准？" : "Microsoft是否要求管理员批准？",
  take: "让智能体处理",
  consentRequired: "你组织的管理员必须批准此连接。",
  showMessage: "显示消息",
  messageTitle: "给管理员的消息",
  messageIntro:
    "你好，\n\n请批准我们组织使用的Open Habitat Microsoft 365应用。可以通过下面的链接批准吗？",
  messageLevel: (levelName) => `级别是${levelName}。`,
  messageAppId: (clientId) => `应用ID是${clientId}。`,
  messageThanks: "谢谢。",
  allows: {
    full: "智能体可以读取和编辑邮件、日历、联系人和文件，读取Teams消息，并以你的名义发送邮件或Teams消息。每次发送前都会先征得你的许可；更改日历仍会发送邀请，文件也可以共享。",
    nosend:
      "智能体可以读取和编辑邮件、日历、联系人和文件，读取Teams消息并撰写邮件草稿，但不能发送邮件或Teams消息。更改日历仍会发送邀请，文件也可以共享。",
    drafts:
      "智能体可以读取邮件、Teams消息、日历、联系人和文件，整理邮件并撰写邮件草稿。不会从账号发出任何内容：没有邮件、Teams消息、日历邀请或共享链接。",
    read: "智能体可以读取邮件、Teams消息、日历、联系人和文件，但不能更改或发送任何内容。",
  },
  unverified:
    "由于发布者尚未验证，Microsoft的页面可能会显示“Unverified”。请将下方的应用ID与页面上的ID核对。批准后页面可能显示“This is not the right page.”，这是正常现象，可以关闭。",
  cannotApprove: {
    site_rule: "由于站点的Microsoft 365规则，无法在此站点批准这个级别。",
    application_missing:
      "此服务器没有这个级别的Microsoft 365应用，管理员无法批准。",
    tool_unavailable: "此服务器缺少必需的工具，无法登录Microsoft 365。",
    personal_account: "个人Microsoft账号没有可批准它的组织管理员。",
  },
  openConversation: "打开对话",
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
  task: (levelName, conversation) =>
    conversation
      ? `请完成我工作账号的连接。我尝试了${levelName}级别，但Microsoft要求管理员批准。账号连接成功后，请告诉对话${conversation}。`
      : `请完成我工作账号的连接。我尝试了${levelName}级别，但Microsoft要求管理员批准。`,
});
