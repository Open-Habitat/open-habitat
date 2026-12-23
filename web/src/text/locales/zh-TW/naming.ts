import { locale } from "../../../i18n";
import { namingText } from "../../naming";

export default locale("zh-TW", namingText, {
  writerElsewhere:
    "另一個Pi（例如在終端機中）正在寫入這個對話。請等它結束後再試一次。",
  notNow:
    "對話當時正在啟動或停止，或狀態在途中有變動。沒有變更任何內容。請稍候再試一次。",
  nameRefused: (reason) => `未變更名稱。${reason}`,
  nativeNameFailed: "無法儲存名稱。請再試一次。",
  differentSavedName: "儲存的名稱和你輸入的不同。",
  waitingForName: "正在等待確認名稱",
  checkingName: "正在檢查名稱是否已儲存",
  nameWarning: (name) => `無法確認名稱「${name}」`,
  nameRejected: "儲存名稱",
  savedName: (name) => `已儲存的名稱：${name}`,
  retryName: "重試",
  editName: "編輯名稱",
  keepCurrentName: "顯示目前名稱",
  undoName: "復原重新命名",
  undoToName: (name) => `還原為名稱「${name}」`,
});
