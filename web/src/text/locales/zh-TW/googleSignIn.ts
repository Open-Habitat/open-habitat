import { formatDate, locale } from "../../../i18n";
import { googleSignInText } from "../../googleSignIn";

const pilotEnd = () =>
  formatDate(new Date("2027-01-09"), {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  });

export default locale("zh-TW", googleSignInText, {
  label: "Google AI Ultra登入",
  subscription: "Google AI Ultra方案",
  signedOut:
    "使用Google AI Ultra方案登入，就能將Gemini模型加入模型選單。登入資訊只會儲存在你自己於此伺服器上的使用者帳號。",
  signedInModels: (models) =>
    `已登入。${models ? `${models}` : ""}Google會在7天後終止登入，屆時請重新登入。`,
  terms: () =>
    `Google的試行計畫到${pilotEnd()}為止。Google的說明引用了免費服務（Unpaid Services）的資料條款，其中允許Google使用你傳送的內容和模型的回覆來改善服務。`,
  pending: "Google登入進行中。",
  unavailableLong:
    "無法使用Google登入。請檢查伺服器的執行環境，以及你自己的~/.pi目錄權限。",
  refusedRow:
    "Google拒絕了已儲存的登入資訊，伺服器也無法自行更新登入資訊。請重新登入。",
  signInUnknown: "無法驗證Google登入狀態。",
  signedIn: "已登入",
  notAvailable: "無法使用",
  signIn: "使用Google登入",
  signInAgain: "重新登入",
  interrupt: "停止Google登入",
  check: "檢查Google登入",
  step1:
    "1. 開啟Google的頁面，使用擁有AI Ultra方案的帳號登入，不需要在這裡輸入密碼。",
  open: "開啟Google登入頁面（新分頁）",
  step2:
    "2. 登入後，瀏覽器會嘗試開啟以http://127.0.0.1開頭的網址，並顯示錯誤頁面，這是正常現象。請從瀏覽器的網址列複製完整網址，貼到這裡。",
  confirm: "確認網址",
  waitingLong: "正在等待Google確認。網址不會重複傳送。",
  preparing: "正在準備登入",
  windowStep1: "在Google的頁面登入",
  windowStep2: "貼上瀏覽器網址列中的網址",
  addressHelp:
    "登入後，瀏覽器會嘗試開啟以http://127.0.0.1開頭的網址，並顯示錯誤頁面。這是正常現象：請從網址列複製完整網址。",
  windowWait: "等待確認",
  waiting: "正在等待Google確認",
  cancel: "取消",
  checkFailed: "檢查Google連線失敗。系統會重新檢查狀態，但不會重複傳送網址。",
  rejected:
    "這個網址不屬於這次登入，因此沒有使用。請在你最後開啟的Google登入頁面完成登入後，再複製網址。",
});
