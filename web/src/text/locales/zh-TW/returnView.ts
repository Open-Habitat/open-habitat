import { locale } from "../../../i18n";
import { returnViewText } from "../../returnView";

export default locale("zh-TW", returnViewText, {
  inTerminal: "正在終端機中執行",
  processRunning: "處理程序執行中",
  historyUnchecked: "無法檢查歷史記錄",
  historyUnreadable: "無法讀取歷史記錄",
  new: "新",
  readOnly: "唯讀",
  heading: "從上次停下的地方繼續",
  intro:
    "關閉瀏覽器視窗不會停止執行中的代理。開啟對話只會顯示歷史記錄，不會啟動代理。能否控制瀏覽器工作階段，取決於它目前的狀態。",
  waitingForYou: "等待你回應",
  running: "執行中",
  conversations: "對話",
  otherConversations: "其他對話",
  emptyWorkspace: "此工作區還沒有對話。",
  empty: "還沒有可顯示的對話。請在左側選擇工作區。",
});
