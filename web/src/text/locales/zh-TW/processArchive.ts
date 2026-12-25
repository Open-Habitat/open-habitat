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
  dialogLeadWorkers:
    "此對話有尚未完成的代理。封存前會停止它們，其工作會保留在分支和工作樹中：",
  dialogLeadBoth:
    "此對話有正在執行的背景處理程序與尚未完成的代理。封存前會全部停止：",
  workerNote: "代理的工作會保留在分支和工作樹中。還原對話不會重新啟動它們。",
  stoppedWorkers: (names: string) =>
    `已停止代理：${names}。其工作會保留在分支和工作樹中。還原對話不會重新啟動它們。`,
  stoppedBoth: (processes: string, workers: string) =>
    `已停止處理程序：${processes}。已停止代理：${workers}；其工作會保留在分支和工作樹中。還原對話不會重新啟動已停止的處理程序或代理。`,
  workersSkipped: "未停止任何代理。",
  workersUnknown: "無法讀取代理的狀態。對話未封存。",
  workersUnknownLead: "你仍然可以封存，但不會停止任何代理。",
  archiveAnyway: "仍然封存",
  workerChildren: (names: string) =>
    `代理啟動了會繼續執行的其他工作：${names}。對話未封存。`,
  workerStopFailed: (stopped: string, remaining: string) =>
    stopped && remaining
      ? `已停止：${stopped}。未能停止代理：${remaining}。對話未封存。`
      : remaining
        ? `未能停止代理：${remaining}。對話未封存。`
        : `已停止：${stopped}。對話未封存。`,
});
