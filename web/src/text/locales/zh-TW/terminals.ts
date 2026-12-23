import { locale } from "../../../i18n";
import { terminalsText } from "../../terminals";

export default locale("zh-TW", terminalsText, {
  readFailed: "無法讀取終端機。",
  unverified: "無法驗證終端機的詳細資訊。",
  shellEnded: "終端機已經結束。",
  shellLimit: "這個工作區已有16個終端機。請先結束一個，再開啟新的。",
  terminalLimit: "開啟的終端機太多。請在其他分頁中關閉一個。",
  unavailable: "伺服器無法開啟終端機：缺少tmux，或tmux沒有啟動。",
  workspaceMissing: "找不到工作區。",
  session: "登入工作階段已失效。請重新載入頁面。",
  failed: "終端機沒有開啟。",
});
