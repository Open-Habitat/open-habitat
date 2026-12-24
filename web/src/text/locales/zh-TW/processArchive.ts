import { locale } from "../../../i18n";
import { processArchiveText } from "../../processArchive";

export default locale("zh-TW", processArchiveText, {
  dialogTitle: "要封存這個對話嗎？",
  handoffTitle: "要在新對話中繼續嗎？",
  handoffLead:
    "新對話開始前會停止以下背景處理程序。新對話會得知已停止的處理程序，並可在需要時重新啟動它們：",
  handoffConfirm: "繼續並停止",
  dialogLead: "此對話有正在執行的背景處理程序。封存前會停止以下處理程序：",
  commandNote: "處理程序尚未完成的工作和記錄檔可能會遺失。",
  cancel: "取消",
  confirm: "封存並停止",
  stopped: (names) =>
    `已停止：${names}。還原對話不會重新啟動已停止的處理程序。`,
  stopFailedBoth: (stopped, remaining) =>
    `已停止：${stopped}。未能停止：${remaining}。對話未封存。`,
  stopFailedRemaining: (remaining) => `未能停止：${remaining}。對話未封存。`,
  stopFailedStopped: (stopped) => `已停止：${stopped}。對話未封存。`,
  piStopFailed: (stopped) =>
    stopped
      ? `已停止：${stopped}。無法確認代理已停止。對話未封存。`
      : "無法確認代理已停止。對話未封存。",
  commitFailed: (stopped) =>
    stopped
      ? `無法儲存封存。已停止：${stopped}。對話未封存。`
      : "無法儲存封存。對話未封存。",
  stateUnknown: "無法讀取背景處理程序的狀態。對話未封存。",
  inProgress: "此對話已在封存中。",
});
