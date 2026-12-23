import { locale } from "../../../i18n";
import { antigravitySignInText } from "../../antigravitySignIn";

export default locale("zh-TW", antigravitySignInText, {
  title: "Antigravity",
  checking: "正在檢查登入狀態…",
  signed_in: "已登入",
  signed_out: "未登入",
  pending: "正在等待Google登入連結…",
  code: "請在Google登入，然後將一次性程式碼貼上到此處。",
  verifying: "Antigravity正在驗證程式碼…",
  cancelled: "登入已取消。",
  expired: "登入已過期。請重新開始。",
  failed: "登入未完成。請重新開始，並使用新程式碼。",
  unavailable:
    "無法檢查Antigravity登入狀態。請讓管理員檢查Antigravity CLI的安裝情況。",
  upgrade_required:
    "在設定中登入需要Antigravity CLI 1.5.28或更高版本。請讓管理員更新。",
  busy: "另一項Antigravity登入操作正在進行。",
  sign_out_failed: "無法確認是否已登出。請重新檢查狀態。",
  unknown: "無法確認登入狀態。請重新檢查狀態。",
  start: "登入",
  cancel: "取消",
  check: "檢查狀態",
  open: "開啟Google登入頁面",
  codeLabel: "一次性程式碼",
  send: "確認程式碼",
  signOut: "登出",
  signOutEffect: "登出會中斷正在執行的Antigravity對話。",
});
