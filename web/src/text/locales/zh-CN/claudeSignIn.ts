import { locale } from "../../../i18n";
import { claudeSignInText } from "../../claudeSignIn";

export default locale("zh-CN", claudeSignInText, {
  label: "Claude登录",
  connected: "已连接Claude订阅",
  unavailableShort: "Claude登录不可用",
  preparing: "正在准备登录",
  accessOnFirst: "发送第一条消息后，才能确定是否有权使用该模型。",
  cannot:
    "目前无法在此服务器上登录Claude。请选择其他方式，或让管理员检查服务器。",
  step1: "在Claude的页面上登录",
  openNewTab: "打开Claude登录页面（新标签页）",
  step2: "粘贴Claude返回的代码",
  codeLabel: "Claude返回的代码",
  confirmCode: "确认代码",
  waitStep: "等待确认",
  waiting: "正在等待Claude确认",
  notResent: "代码不会重新发送。",
  cancelAttempt: "取消此次登录",
  signInAgainClaude: "重新登录Claude",
  start: "开始登录",
  checkState: "检查状态",
  checkFailed: "检查Claude连接失败。系统会重新检查状态，但不会重复提交代码。",
  ownPage: "登录在Claude自己的页面上进行。无需在此处输入密码。",
  subscription: "Claude订阅",
  signedInModels: (models) =>
    `已登录。${models ? `${models}` : ""}发送第一条消息后，才能确定是否有权使用该模型。`,
  unavailableLong:
    "Claude登录不可用。请检查服务器的运行环境，以及你自己的~/.claude目录的权限。",
  pending: "正在登录Claude，尚未完成。",
  signedOut:
    "使用Claude订阅登录，即可将其模型加入模型选择器。登录信息仅保存在你自己在此服务器上的用户下。",
  signedIn: "已登录",
  notAvailable: "不可用",
  interrupt: "停止Claude登录",
  signInAgain: "重新登录",
  signIn: "登录Claude",
  check: "检查Claude登录",
  settingsStep1: "1. 打开Claude的页面并登录。无需在此处输入密码。",
  open: "打开Claude登录页面",
  settingsStep2: "2. Claude返回的代码",
  confirmClaudeCode: "确认Claude代码",
  waitingLong: "正在等待Claude确认。代码不会重新发送。",
  cancel: "取消",
  ended: "你的Claude登录已失效。",
  refusedRow: "Claude拒绝了已保存的登录信息，服务器无法自行续期。请重新登录。",
});
