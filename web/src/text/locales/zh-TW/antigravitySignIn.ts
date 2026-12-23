import { locale } from "../../../i18n";
import { antigravitySignInText } from "../../antigravitySignIn";

export default locale("zh-TW", antigravitySignInText, {
  title: "Antigravity",
  checking: "正在檢查登入狀態…",
  signed_in: "已登入",
  signed_out: "未登入",
  pending: "正在等待Google登入連結…",
  code: "請在Google登入，然後將一次性驗證碼貼到這裡。",
  verifying: "Antigravity正在檢查驗證碼…",
  cancelled: "已取消登入。",
  expired: "登入已逾時。請重新開始。",
  failed: "登入未完成。請重新開始，並使用新的驗證碼。",
  unavailable:
    "無法檢查Antigravity登入狀態。請維運人員檢查Antigravity CLI的安裝。",
  upgrade_required:
    "要從設定登入，需要Antigravity CLI 1.5.28或更新版本。請維運人員更新。",
  busy: "另一項Antigravity登入操作正在進行中。",
  sign_out_failed: "無法確認是否已登出。請重新檢查狀態。",
  unknown: "無法確認登入狀態。請重新檢查狀態。",
  start: "登入",
  cancel: "取消",
  check: "檢查狀態",
  open: "開啟Google登入頁面",
  codeLabel: "一次性驗證碼",
  send: "確認驗證碼",
  signOut: "登出",
  signOutEffect: "登出會中斷執行中的Antigravity對話。",
});
