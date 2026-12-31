import { locale } from "../../../i18n";
import { microsoftProtectedText } from "../../microsoftProtected";

export default locale("zh-CN", microsoftProtectedText, {
  title: "受保护的Microsoft连接",
  pausedByRule:
    "管理员已在此服务器上暂停受保护的Microsoft连接。智能体无法使用这些连接，也无法添加新连接。你的连接和选择都会保留，你可以断开连接。",
  intro:
    "智能体不会看到你的登录信息。你可以决定它能在你的Microsoft账号中做什么。",
  loading: "正在读取连接…",
  connect: "连接Microsoft 365",
  connectAnother: "连接其他组织",
  signInAgain: "重新登录",
  disconnect: "断开连接",
  refresh: "检查",
  retry: "重试",
  choose: "选择智能体可以做什么",
  cancel: "取消",
  close: "关闭",
  done: "完成",
  save: "保存此选择",
  unknownAccount: "未知账号",

  statusFailed: "未能读取连接状态。",
  unchanged: (time) => `检查于${time}，没有变化。`,
  noApplication: "管理员还没有在此服务器上批准任何组织。",
  connected: "连接已就绪。智能体目前还不能执行任何操作。",
  signIn: {
    declined: "登录已在Microsoft页面上取消。",
    expired: "登录未完成或已超时。",
    site_limit: "本站的 Microsoft 365 访问上限阻止了登录。",
    application: "Microsoft未接受此服务器的应用。请让管理员检查该应用。",
    account_mismatch: "Microsoft返回了另一个账号的信息，因此未建立连接。",
    unavailable: "连接中断，未能完成登录。",
    failed: "登录失败。",
  },
  problem: {
    sign_in: "你需要重新登录，智能体才能访问Microsoft。你的选择会保留。",
    withdrawn: "管理员已停用此组织，因此智能体无法使用此连接。",
    application:
      "管理员已更换该组织的应用。请重新登录，然后选择智能体可以做什么。",
    unsaved: "未能保存你上次的选择。在你重新选择之前，智能体无法使用此连接。",
    unreadable:
      "无法读取此连接的信息，因此智能体无法使用它。请断开连接后重新连接。",
  },

  services: "连接状态",
  service: { files: "文件", mail: "邮件", calendar: "日历" },
  switch: {
    files_read: {
      name: "文件名称",
      detail: "查找SharePoint站点，并查看文档库中文件和文件夹的名称。",
    },
    files_content: {
      name: "文件内容",
      detail: "搜索文件内容，并将文件下载到此服务器。",
    },
    mail_read: {
      name: "读取邮件",
      detail: "读取和搜索邮件，并下载邮件附件。",
    },
    mail_drafts: {
      name: "草稿",
      detail: "撰写草稿，并修改它自己撰写的草稿。",
    },
    calendar_read: {
      name: "读取日历",
      detail: "查看你自己的日历事件（包括私密事件）以及你的空闲和忙碌时间。",
    },
  },
  newBadge: "新",
  serviceState: {
    allowed: "已允许",
    blocked: "已阻止",
    notGranted: "Microsoft未授予",
    problem: "不可用",
  },
  agent: "智能体",
  agentCount: (on, all) => `智能体访问权限：已允许${on}项，共${all}项`,

  windowTitle: "智能体访问权限",
  windowLead:
    "选择智能体可以通过此连接做什么。更改会立即生效，正在进行的工作也不例外。",
  bundle: {
    read: {
      name: "读取和搜索",
      detail: "智能体可以查看并带入对话的内容。",
    },
    change: {
      name: "更改",
      detail: "草稿保存在Outlook的“草稿”文件夹中，由你自己发送。",
    },
  },
  bundleServices: (bundle) => `${bundle}：服务`,
  allowed: "已允许",
  blocked: "已阻止",
  partial: (on, all) => `部分允许：${on}项，共${all}项`,
  notGranted: "Microsoft未授予",
  notGrantedReason:
    "你的组织未授予带锁标记的权限。管理员在Microsoft中添加后，请重新登录。",
  calendarNotGranted:
    "你的组织尚未授予日历读取权限。请让 Microsoft 管理员授予该权限。如果之后这里仍未显示该权限，请重新登录。",
  changedElsewhere: "该选择已在其他地方更改。现在显示的是最新状态。",
  changeFailed: "未能保存你的选择。",

  connectTitle: "连接Microsoft 365",
  connectLead:
    "你将在Microsoft自己的页面上登录。一开始智能体不能执行任何操作，由你选择允许哪些操作。",
  organisation: "组织",
  continue: "继续前往Microsoft",
  connectFailed: "未能开始登录。",

  disconnectTitle: (address) => `要断开${address}的连接吗？`,
  disconnectLead:
    "登录信息和你的选择将从此服务器移除，智能体会立即失去访问权限。Microsoft中的内容不会被删除。",
  disconnectFailed: "未能断开连接。请重试。",
});
