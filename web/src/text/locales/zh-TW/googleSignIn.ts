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
    "使用Google AI Ultra方案登入，即可將Gemini模型加入模型選擇器。登入資訊僅儲存在你自己在此伺服器上的使用者下。",
  signedInModels: (models) =>
    `已登入。${models ? `${models}` : ""}Google會在7天后終止此登入；屆時請重新登入。`,
  terms: () =>
    `Google的試點持續到${pilotEnd()}。Google的指南引用了其免費服務的資料條款，這些條款允許Google使用你傳送的內容和模型的回覆來改進其服務。`,
  pending: "正在登入Google，尚未完成。",
  unavailableLong:
    "Google登入不可用。請檢查伺服器的執行環境，以及你自己的~/.pi目錄的權限。",
  refusedRow: "Google拒絕了已儲存的登入資訊，伺服器無法自行續期。請重新登入。",
  signInUnknown: "無法驗證Google登入狀態。",
  signedIn: "已登入",
  notAvailable: "不可用",
  signIn: "使用Google登入",
  signInAgain: "重新登入",
  interrupt: "停止Google登入",
  check: "檢查Google登入",
  step1:
    "1. 開啟Google的頁面，使用擁有AI Ultra方案的帳號登入。無需在此處輸入密碼。",
  open: "開啟Google登入頁面（新分頁）",
  step2:
    "2. 登入後，瀏覽器會嘗試開啟以http://127.0.0.1開頭的地址，並顯示錯誤頁面。這是正常現象。請從瀏覽器位址列複製完整地址，並貼上到這裡。",
  confirm: "確認地址",
  waitingLong: "正在等待Google確認。地址不會重新傳送。",
  preparing: "正在準備登入",
  windowStep1: "在Google的頁面上登入",
  windowStep2: "貼上瀏覽器位址列中的地址",
  addressHelp:
    "登入後，瀏覽器會嘗試開啟以http://127.0.0.1開頭的地址，並顯示錯誤頁面。這是正常現象：請從位址列複製完整地址。",
  windowWait: "等待確認",
  waiting: "正在等待Google確認",
  cancel: "取消",
  checkFailed: "檢查Google連線失敗。系統會重新檢查狀態，但不會重複提交地址。",
  rejected:
    "該地址不屬於此次登入，因此沒有使用。請在完成最近一次開啟的Google登入後複製地址。",
});
