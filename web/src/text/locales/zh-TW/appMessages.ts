import { locale } from "../../../i18n";
import { appMessagesText } from "../../appMessages";

export default locale("zh-TW", appMessagesText, {
  failed: "失敗",
  exitCode: (n) => `退出程式碼${n}`,
  timeout: (s) => `${s}秒後超時`,
  aborted: "已中止",
  clone: {
    interrupted: "已中斷",
    queued: "排隊中",
    refused: "未能開始",
    percent: (n) => `${n}%`,
    cloning: "正在複製",
    failed: "失敗",
    done: "已完成",
    stopped: "已停止",
  },
  replacedMessage: (path) =>
    `我儲存了${path}，並覆蓋了你在其中所做的變更。請重新讀取該檔案，然後再繼續。`,
  storageFull: "儲存空間已滿。請聯絡管理員提高儲存上限。",
  deletionUnconfirmed: "無法確認工作區是否已刪除。",
  files: "檔案",
});
