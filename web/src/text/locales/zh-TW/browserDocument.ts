import { locale } from "../../../i18n";
import { browserDocumentText } from "../../browserDocument";

export default locale("zh-TW", browserDocumentText, {
  leaveConflict: (file, agent) =>
    agent
      ? `代理改了${file}中的同一處。你的文字會留在編輯器裡，直到你捨棄為止。`
      : `${file}的同一處已在其他地方變更。你的文字會留在編輯器裡，直到你捨棄為止。`,
  unsupported: "不支援這個檔案的類型、字元編碼或保護中繼資料。",
  tooLarge: "檔案太大。大小上限為1 MiB。",
  imageTooLarge: "圖片太大。大小上限為32 MiB。",
  unreadable: (file) => `無法從工作區開啟${file}。`,
  savedMerged: (agent) =>
    `已儲存。檔案現在同時包含你的變更和${agent ? "代理的變更" : "磁碟上的變更"}。`,
  savedReplacedAgent: (n, noted) =>
    `已儲存。代理的${n}處變更已由你的文字取代${noted ? "；對話中留有記錄" : ""}。`,
  savedReplacedDisk: (n) => `已儲存。磁碟上的${n}處變更已由你的文字取代。`,
  noSaveReply: "儲存後沒有收到回應。你的文字沒有寫入磁碟，仍留在編輯器裡。",
  saveUnknown:
    "無法確認是否已儲存。你的文字會保留。你回到這個視窗時，會重新檢查檔案。",
  invalidText: "文字中有無法儲存的字元。",
  saveFailed: "儲存失敗。你的文字會保留。",
  keptChanging:
    "儲存期間，磁碟上的檔案變更了好幾次。你的文字會保留，請稍後再試。",
});
