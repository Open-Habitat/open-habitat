import { locale } from "../../../i18n";
import { claudeSignInText } from "../../claudeSignIn";

export default locale("zh-TW", claudeSignInText, {
  label: "Claude登入",
  connected: "已連接Claude訂閱",
  unavailableShort: "無法使用Claude登入",
  preparing: "正在準備登入",
  accessOnFirst: "傳送第一則訊息時，才能確定是否可以使用該模型。",
  cannot:
    "目前無法在此伺服器上登入Claude。請選擇其他方式，或請管理員檢查伺服器。",
  step1: "在Claude的頁面登入",
  openNewTab: "開啟Claude登入頁面（新分頁）",
  step2: "貼上Claude提供的驗證碼",
  codeLabel: "Claude提供的驗證碼",
  confirmCode: "確認驗證碼",
  waitStep: "等待確認",
  waiting: "正在等待Claude確認",
  notResent: "驗證碼不會重複傳送。",
  cancelAttempt: "取消這次登入",
  signInAgainClaude: "重新登入Claude",
  start: "開始登入",
  checkState: "檢查狀態",
  checkFailed: "檢查Claude連線失敗。系統會重新檢查狀態，但不會重複傳送驗證碼。",
  ownPage: "登入會在Claude自己的頁面上完成，不需要在這裡輸入密碼。",
  subscription: "Claude訂閱",
  signedInModels: (models) =>
    `已登入。${models ? `${models}` : ""}傳送第一則訊息時，才能確定是否可以使用該模型。`,
  unavailableLong:
    "無法使用Claude登入。請檢查伺服器的執行環境，以及你自己的~/.claude目錄權限。",
  pending: "Claude登入進行中。",
  signedOut:
    "使用Claude訂閱登入，就能將其模型加入模型選單。登入資訊只會儲存在你自己於此伺服器上的使用者帳號。",
  signedIn: "已登入",
  notAvailable: "無法使用",
  interrupt: "停止Claude登入",
  signInAgain: "重新登入",
  signIn: "登入Claude",
  check: "檢查Claude登入",
  settingsStep1: "1. 開啟Claude的頁面並登入，不需要在這裡輸入密碼。",
  open: "開啟Claude登入頁面",
  settingsStep2: "2. Claude提供的驗證碼",
  confirmClaudeCode: "確認Claude驗證碼",
  waitingLong: "正在等待Claude確認。驗證碼不會重複傳送。",
  cancel: "取消",
  ended: "你的Claude登入已失效。",
  refusedRow:
    "Claude拒絕了已儲存的登入資訊，伺服器也無法自行更新登入資訊。請重新登入。",
});
