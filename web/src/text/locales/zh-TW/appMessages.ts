import { locale } from "../../../i18n";
import { appMessagesText } from "../../appMessages";

export default locale("zh-TW", appMessagesText, {
  failed: "失敗",
  exitCode: (n) => `結束代碼${n}`,
  timeout: (s) => `${s}秒後逾時`,
  aborted: "已中止",
  clone: {
    interrupted: "已中斷",
    queued: "排隊中",
    refused: "未開始",
    percent: (n) => `${n}%`,
    cloning: "複製中",
    failed: "失敗",
    done: "已完成",
    stopped: "已停止",
  },
  replacedMessage: (path) =>
    `我儲存了${path}，並取代了你在其中所做的變更。請重新讀取這個檔案再繼續。`,
  storageFull: "儲存空間已滿。請管理員提高儲存配額。",
  deletionUnconfirmed: "無法確認工作區是否已刪除。",
  files: "檔案",
});
