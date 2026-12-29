import { locale } from "../../../i18n";
import { processArchiveText } from "../../processArchive";

export default locale("zh-TW", processArchiveText, {
  dialogTitle: "要封存這個對話嗎？",
  handoffTitle: "要在新對話中繼續嗎？",
  handoffLead:
    "新對話開始前會停止以下背景處理程序。Taskfleet 執行會自動移到新對話。新對話會得知已停止的處理程序，並可在需要時重新啟動它們：",
  handoffConfirm: "繼續並停止",
  dialogLead: "此對話有正在執行的背景處理程序。封存前會停止以下處理程序：",
  sharingLead: "封存前會結束分享。以下人員將失去存取權限或邀請：",
  participantJoined: "已加入對話",
  participantInvited: "已邀請，尚未加入",
  sharingNote: "還原對話不會恢復參與者或邀請。",
  commandNote: "處理程序尚未完成的工作和記錄檔可能會遺失。",
  processRestoreNote: "還原對話不會重新啟動已停止的處理程序。",
  showCommand: "顯示指令",
  processLost: "停止後，它尚未完成的工作和記錄檔會遺失。",
  processWaitOther:
    "這只是在等待另一個對話中的 Taskfleet 執行。停止後，等待會結束；該執行仍留在原對話中，不會移動。",
  processWaitUnknown:
    "無法判斷它是否只是在等待。如果它還做其他事，尚未完成的工作和記錄檔會遺失；如果只是在等待，則不會遺失任何內容。",
  cancel: "取消",
  confirm: "封存並停止",
  confirmSharing: "封存並結束分享",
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
  dialogLeadWorkers: "此對話有尚未完成的代理。封存前會停止它們：",
  dialogLeadBoth:
    "此對話有正在執行的背景處理程序與尚未完成的代理。封存前會全部停止：",
  dialogLeadHelpers:
    "此對話有一個協助代理正在進行一輪工作。封存前會停止這一輪：",
  dialogLeadProcessesAndHelpers:
    "此對話有正在執行的背景處理程序，並有一個協助代理正在進行一輪工作。封存前會停止這些處理程序並中斷協助代理的這一輪：",
  dialogLeadWorkersAndHelpers:
    "此對話有尚未完成的工作代理，並有一個協助代理正在進行一輪工作。封存前會停止工作代理並中斷協助代理的這一輪：",
  dialogLeadAll:
    "此對話有正在執行的背景處理程序、尚未完成的工作代理和正在進行一輪工作的協助代理。封存前會停止這些處理程序和工作代理，並中斷協助代理的這一輪：",
  workerNote: "代理的工作會保留在分支和工作樹中。還原對話不會重新啟動它們。",
  helperNote:
    "協助代理、其工作階段和未提交的變更都會保留；其工作會保留在分支和工作樹中。還原對話不會開始新的一輪。",
  workerHelperNote:
    "工作代理和協助代理的工作會保留在分支和工作樹中。協助代理、其工作階段和未提交的變更都會保留。還原對話不會重新啟動工作代理，也不會開始新的一輪協助工作。",
  stoppedWorkers: (names: string) =>
    `已停止代理：${names}。其工作會保留在分支和工作樹中。還原對話不會重新啟動它們。`,
  stoppedHelpers: (names: string) =>
    `已停止協助代理的一輪：${names}。協助代理、其工作階段和未提交的變更都已保留；其工作會保留在分支和工作樹中。還原對話不會開始新的一輪。`,
  stoppedBoth: (processes: string, workers: string) =>
    `已停止處理程序：${processes}。已停止代理：${workers}；其工作會保留在分支和工作樹中。還原對話不會重新啟動已停止的處理程序或代理。`,
  sharingEnded: (names: string) =>
    `已結束分享：${names}。還原對話不會恢復參與者或邀請。`,
  workersSkipped: "未停止任何代理。",
  workersUnknown: "無法讀取代理的狀態。對話未封存。",
  workersUnknownLead: "你仍然可以封存，但不會停止任何代理。",
  archiveAnyway: "仍然封存",
  workerStarted: (n: number) => `還啟動了 ${n} 個代理，它們也會停止`,
  workerStopFailed: (stopped: string, remaining: string) =>
    stopped && remaining
      ? `已停止：${stopped}。未能停止：${remaining}。對話未封存。`
      : remaining
        ? `未能停止：${remaining}。對話未封存。`
        : `已停止：${stopped}。對話未封存。`,
});
