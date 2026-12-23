import { formatDate, locale } from "../../../i18n";
import { googleSignInText } from "../../googleSignIn";

const pilotEnd = () =>
  formatDate(new Date("2027-01-09"), {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  });

export default locale("zh-CN", googleSignInText, {
  label: "Google AI Ultra登录",
  subscription: "Google AI Ultra套餐",
  signedOut:
    "使用Google AI Ultra套餐登录，即可将Gemini模型加入模型选择器。登录信息仅保存在你自己在此服务器上的用户下。",
  signedInModels: (models) =>
    `已登录。${models ? `${models}` : ""}Google会在7天后终止此登录；届时请重新登录。`,
  terms: () =>
    `Google的试点持续到${pilotEnd()}。Google的指南引用了其免费服务的数据条款，这些条款允许Google使用你发送的内容和模型的回复来改进其服务。`,
  pending: "正在登录Google，尚未完成。",
  unavailableLong:
    "Google登录不可用。请检查服务器的运行环境，以及你自己的~/.pi目录的权限。",
  refusedRow: "Google拒绝了已保存的登录信息，服务器无法自行续期。请重新登录。",
  signInUnknown: "无法验证Google登录状态。",
  signedIn: "已登录",
  notAvailable: "不可用",
  signIn: "使用Google登录",
  signInAgain: "重新登录",
  interrupt: "停止Google登录",
  check: "检查Google登录",
  step1:
    "1. 打开Google的页面，使用拥有AI Ultra套餐的账号登录。无需在此处输入密码。",
  open: "打开Google登录页面（新标签页）",
  step2:
    "2. 登录后，浏览器会尝试打开以http://127.0.0.1开头的地址，并显示错误页面。这是正常现象。请从浏览器地址栏复制完整地址，并粘贴到这里。",
  confirm: "确认地址",
  waitingLong: "正在等待Google确认。地址不会重新发送。",
  preparing: "正在准备登录",
  windowStep1: "在Google的页面上登录",
  windowStep2: "粘贴浏览器地址栏中的地址",
  addressHelp:
    "登录后，浏览器会尝试打开以http://127.0.0.1开头的地址，并显示错误页面。这是正常现象：请从地址栏复制完整地址。",
  windowWait: "等待确认",
  waiting: "正在等待Google确认",
  cancel: "取消",
  checkFailed: "检查Google连接失败。系统会重新检查状态，但不会重复提交地址。",
  rejected:
    "该地址不属于此次登录，因此没有使用。请在完成最近一次打开的Google登录后复制地址。",
});
