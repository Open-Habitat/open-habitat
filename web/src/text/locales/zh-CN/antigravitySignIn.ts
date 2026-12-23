import { locale } from "../../../i18n";
import { antigravitySignInText } from "../../antigravitySignIn";

export default locale("zh-CN", antigravitySignInText, {
  title: "Antigravity",
  checking: "正在检查登录状态…",
  signed_in: "已登录",
  signed_out: "未登录",
  pending: "正在等待Google登录链接…",
  code: "请在Google登录，然后将一次性代码粘贴到此处。",
  verifying: "Antigravity正在验证代码…",
  cancelled: "登录已取消。",
  expired: "登录已过期。请重新开始。",
  failed: "登录未完成。请重新开始，并使用新代码。",
  unavailable:
    "无法检查Antigravity登录状态。请让管理员检查Antigravity CLI的安装情况。",
  upgrade_required:
    "在设置中登录需要Antigravity CLI 1.5.28或更高版本。请让管理员更新。",
  busy: "另一项Antigravity登录操作正在进行。",
  sign_out_failed: "无法确认是否已退出登录。请重新检查状态。",
  unknown: "无法确认登录状态。请重新检查状态。",
  start: "登录",
  cancel: "取消",
  check: "检查状态",
  open: "打开Google登录页面",
  codeLabel: "一次性代码",
  send: "确认代码",
  signOut: "退出登录",
  signOutEffect: "退出登录会中断正在运行的Antigravity对话。",
});
