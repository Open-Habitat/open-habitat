import { locale } from "../../../i18n";
import { returnViewText } from "../../returnView";

export default locale("zh-TW", returnViewText, {
  inTerminal: "正在終端機中執行",
  processRunning: "處理程序正在執行",
  historyUnchecked: "無法檢查歷史記錄",
  historyUnreadable: "歷史記錄不可讀",
  new: "新",
  readOnly: "唯讀",
  heading: "從上次停下的地方繼續",
  intro:
    "關閉瀏覽器視窗不會停止正在執行的代理。開啟對話會顯示其歷史記錄，但不會啟動代理。能否控制瀏覽器工作階段取決於其目前狀態。",
  waitingForYou: "等待你回應",
  running: "正在執行",
  conversations: "對話",
  otherConversations: "其他對話",
  emptyWorkspace: "此工作區還沒有對話。",
  empty: "還沒有可顯示的對話。請在左側選擇工作區。",
});
