import { locale } from "../../../i18n";
import { terminalsText } from "../../terminals";

export default locale("zh-TW", terminalsText, {
  readFailed: "無法讀取終端機。",
  unverified: "無法驗證終端機詳情。",
  shellEnded: "終端機已結束。",
  shellLimit: "此工作區已有16個終端機。請先結束一個，再開啟新的終端機。",
  terminalLimit: "開啟的終端機過多。請在其他分頁中關閉一個。",
  unavailable: "伺服器無法開啟終端機：tmux缺失或未能啟動。",
  workspaceMissing: "找不到工作區。",
  session: "登入工作階段已失效。請重新載入頁面。",
  failed: "終端機未能開啟。",
});
