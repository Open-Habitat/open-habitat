import { locale } from "../../../i18n";
import { claudeSignInText } from "../../claudeSignIn";

export default locale("zh-TW", claudeSignInText, {
  label: "Claude登入",
  connected: "已連線Claude訂閱",
  unavailableShort: "Claude登入不可用",
  preparing: "正在準備登入",
  accessOnFirst: "傳送第一則訊息後，才能確定是否有權使用該模型。",
  cannot:
    "目前無法在此伺服器上登入Claude。請選擇其他方式，或讓管理員檢查伺服器。",
  step1: "在Claude的頁面上登入",
  openNewTab: "開啟Claude登入頁面（新分頁）",
  step2: "貼上Claude返回的程式碼",
  codeLabel: "Claude返回的程式碼",
  confirmCode: "確認程式碼",
  waitStep: "等待確認",
  waiting: "正在等待Claude確認",
  notResent: "程式碼不會重新傳送。",
  cancelAttempt: "取消此次登入",
  signInAgainClaude: "重新登入Claude",
  start: "開始登入",
  checkState: "檢查狀態",
  checkFailed: "檢查Claude連線失敗。系統會重新檢查狀態，但不會重複提交程式碼。",
  ownPage: "登入在Claude自己的頁面上進行。無需在此處輸入密碼。",
  subscription: "Claude訂閱",
  signedInModels: (models) =>
    `已登入。${models ? `${models}` : ""}傳送第一則訊息後，才能確定是否有權使用該模型。`,
  unavailableLong:
    "Claude登入不可用。請檢查伺服器的執行環境，以及你自己的~/.claude目錄的權限。",
  pending: "正在登入Claude，尚未完成。",
  signedOut:
    "使用Claude訂閱登入，即可將其模型加入模型選擇器。登入資訊僅儲存在你自己在此伺服器上的使用者下。",
  signedIn: "已登入",
  notAvailable: "不可用",
  interrupt: "停止Claude登入",
  signInAgain: "重新登入",
  signIn: "登入Claude",
  check: "檢查Claude登入",
  settingsStep1: "1. 開啟Claude的頁面並登入。無需在此處輸入密碼。",
  open: "開啟Claude登入頁面",
  settingsStep2: "2. Claude返回的程式碼",
  confirmClaudeCode: "確認Claude程式碼",
  waitingLong: "正在等待Claude確認。程式碼不會重新傳送。",
  cancel: "取消",
  refusedRow: "Claude拒絕了已儲存的登入資訊，伺服器無法自行續期。請重新登入。",
});
