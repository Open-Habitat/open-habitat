import { locale } from "../../../i18n";
import { piDeviceSignInText } from "../../piDeviceSignIn";

export default locale("zh-CN", piDeviceSignInText, {
  outcomes: {
    waiting: {
      label: "正在准备登录",
      detail: "正在准备确认代码。请稍候。",
    },
    cancelling: {
      label: "正在取消登录",
      detail: "请稍候。",
    },
    start: {
      label: "需要登录ChatGPT",
      detail: "登录你的ChatGPT账号，即可开始在工作区中工作。",
    },
    connected: {
      label: "ChatGPT登录已确认",
      detail: "现在可以前往你的工作区。",
    },
    expired: {
      label: "本次登录已结束",
      detail: "此代码已失效。无法确定登录是否成功。你可以用新的代码重新开始。",
    },
    interrupted: {
      label: "登录中断",
      detail: "请先检查登录状态，再重试。",
    },
    failed: {
      label: "登录失败",
      detail: "请用新的代码重试。如果错误反复出现，请联系管理员。",
    },
    unavailable: {
      label: "登录中断",
      detail: "无法检查状态。请尝试重新检查。",
    },
  },
  deviceSetting: "必须在ChatGPT的安全设置中启用设备代码登录。",
  disabled: {
    title: "ChatGPT不允许使用设备代码登录",
    intro: "请启用此设置，然后重试：",
    open: "打开ChatGPT的“安全和登录”设置（新标签页），找到“应用安全”。",
    steps: [
      "启用“为Codex、Excel、PowerPoint和Word启用设备代码登录”。",
      "返回此处并点击“重试”。",
    ],
    shotAlt:
      "ChatGPT：设置 › 安全和登录，“应用安全”；其中突出显示了设备代码登录设置",
    workspace:
      "如果你使用Business或Enterprise工作区，此设置可能由工作区管理员控制。",
    retry: "重试",
  },
  copied: "代码已复制到剪贴板。",
  copyFailed: "复制失败。请手动选择并复制代码。",
  hint: "登录在OpenAI自己的页面上进行。无需在此输入密码。",
  label: "ChatGPT登录",
  eyebrow: "入门设置",
  title: "登录你的OpenAI账号",
  checking: "正在检查状态",
  step1: "复制代码",
  copyCode: "复制代码",
  step2: "在OpenAI的页面上输入代码",
  openPage: "打开OpenAI的确认页面（新标签页）",
  step3: "返回此处并等待",
  waiting: "正在等待OpenAI确认",
  autoRefresh: "登录后，此页面会自动更新。",
  unsafe: "无法安全地显示确认页面或代码。请重新开始登录。",
  interrupted: "登录中断",
  unconfirmed: "无法确认状态",
  checkingServer: "正在检查服务器状态。",
  check: "检查状态",
  cancel: "取消本次登录",
  start: "开始登录",
  retry: "重新开始登录",
  back: "返回选择GitHub代码仓库",
});
