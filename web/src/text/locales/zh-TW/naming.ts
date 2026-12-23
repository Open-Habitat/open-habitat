import { locale } from "../../../i18n";
import { namingText } from "../../naming";

export default locale("zh-TW", namingText, {
  writerElsewhere:
    "另一個Pi正在寫入此對話，例如在終端機中。請等它結束後再重試。",
  notNow:
    "對話當時正在啟動或停止，或其狀態在此期間發生了變化。沒有變更任何內容。請稍候再重試。",
  nameRefused: (reason) => `名稱未變更。${reason}`,
  nativeNameFailed: "無法儲存名稱。請重試。",
  differentSavedName: "已儲存的名稱與你輸入的不同。",
  waitingForName: "正在等待名稱確認",
  checkingName: "正在檢查名稱是否已儲存",
  nameWarning: (name) => `名稱「${name}」未得到確認`,
  nameRejected: "儲存名稱",
  savedName: (name) => `已儲存的名稱：${name}`,
  retryName: "重試",
  editName: "編輯名稱",
  keepCurrentName: "顯示目前名稱",
  undoName: "撤銷重新命名",
  undoToName: (name) => `恢復名稱「${name}」`,
});
