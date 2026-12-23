import { locale } from "../../../i18n";
import { googleConnectText } from "../../googleConnect";

export default locale("zh-CN", googleConnectText, {
  note: "Google可能会警告，它尚未验证此服务器的应用。",
  noteCheck: (host) => `仅当你认识服务器${host}时才继续。`,
  blocked:
    "如果Google显示“Access blocked”（访问被阻止），请让此服务器的管理员允许个人账号。",
  more: "如果Google发出警告或阻止我怎么办？",
  less: "隐藏帮助",
  waitLink: "Google发出了警告或阻止了你？",
  stoppedGroup: "Google阻止了你",
  who: {
    self: "你可以自行继续",
    server: "联系此服务器的管理员",
    org: "联系工作或学校账号的管理员",
    wait: "等待一段时间后重试",
  },
  help: {
    warning: "Google警告尚未验证此应用",
    unfamiliar: "名称或页面看起来不熟悉",
    org: "你的组织不允许使用此应用",
    internal: "此应用仅供其所属组织的账号使用",
    testing: "此应用仅供测试人员使用",
    cap: "此应用不再接受更多用户",
    rate: "新登录次数过多",
  },
  warningBody:
    "服务器管理员在Google注册了自己的应用，但Google尚未审核。出现警告并不代表有任何故障。",
  warningCheck: "仅当标签页的地址以下列内容开头时才继续：",
  pathLead: "在英文版Google页面中：",
  pathNote:
    "“…”处为应用的名称或标识符。其他语言的Google页面可能使用不同的文字，具体措辞未经确认。",
  noWarning: "如果没有出现警告，也不代表缺少什么。",
  unfamiliarBody:
    "不要继续。请关闭Google标签页，取消此对话框，并询问服务器管理员该应用在Google中显示的名称。",
  noShare:
    "任何人都不需要你的Google密码或返回地址。不要将它们提供给任何人，包括智能体。",
  orgBody:
    "工作或学校账号的管理员可以在Google管理控制台中使用此标识符信任该应用。批准可能需要一天才能生效。这不会影响个人Gmail账号。",
  clientId: "应用标识符（client ID）",
  internalBody:
    "此应用目前只接受管理员所在组织的账号。请使用组织账号登录，或让管理员同时允许个人账号。",
  testingBody:
    "此应用仍处于测试阶段。请让服务器管理员将你的账号添加为测试人员，或发布该应用。",
  capBody:
    "Google限制了可以连接到未验证应用的新用户总数，且此限额不会重置。请告知服务器管理员。",
  rateBody:
    "Google限制了新用户加入的速度。请稍后重试。如果再次发生，请告知服务器管理员。",
  code: "Google错误代码：",
  retryNoHelp: "重试无法解决问题。",
  stoppedAtGoogle:
    "你在Google页面上中止了登录，未连接任何账号。你可以重新打开Google继续，或取消。",
  googleError: (code) =>
    `Google因错误${code}终止了登录，未连接任何账号。你可以重新打开Google，或取消。`,
  grantLead: "智能体现在可以使用",
  grantNo: "未授予",
  grantPartial: "你可以稍后重新登录，授予缺少的权限。",
  placeholder: "示意图，并非Google的真实界面。",
  alt: {
    warning: "Google警告示意图：Advanced链接",
    warningOpen: "Google警告示意图：Go to … (unsafe)链接",
  },
});
