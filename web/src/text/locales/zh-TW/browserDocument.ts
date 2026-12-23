import { locale } from "../../../i18n";
import { browserDocumentText } from "../../browserDocument";

export default locale("zh-TW", browserDocumentText, {
  leaveConflict: (file, agent) =>
    agent
      ? `代理修改了${file}中的同一處內容。你的文本會保留在編輯器中，直到你將其放棄。`
      : `${file}中的同一處內容已在別處被修改。你的文本會保留在編輯器中，直到你將其放棄。`,
  unsupported: "不支援該檔案的型別、字元編碼或保護後設資料。",
  tooLarge: "檔案過大。大小上限為1 MiB。",
  imageTooLarge: "圖片過大。大小上限為32 MiB。",
  unreadable: (file) => `無法從工作區開啟${file}。`,
  savedMerged: (agent) =>
    `已儲存。檔案現在同時包含你的變更和${agent ? "代理的變更" : "磁碟上的變更"}。`,
  savedReplacedAgent: (n, noted) =>
    `已儲存。代理的${n}處變更已被你的文本替換${noted ? "；對話中對此留有記錄" : ""}。`,
  savedReplacedDisk: (n) => `已儲存。磁碟上的${n}處變更已被你的文本替換。`,
  noSaveReply: "沒有收到儲存操作的回應。你的文本未寫入磁碟，仍保留在編輯器中。",
  saveUnknown:
    "無法確認是否已儲存。你的文本會保留。當你返回此視窗時，將重新檢查檔案。",
  invalidText: "文本包含無法儲存的字元。",
  saveFailed: "儲存失敗。你的文本會保留。",
  keptChanging:
    "儲存期間，磁碟上的檔案多次發生變更。你的文本會保留；請稍後重試。",
});
