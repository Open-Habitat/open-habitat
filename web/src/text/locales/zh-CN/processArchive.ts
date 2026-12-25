import { locale } from "../../../i18n";
import { processArchiveText } from "../../processArchive";

export default locale("zh-CN", processArchiveText, {
  dialogTitle: "要归档此对话吗？",
  handoffTitle: "要在新对话中继续吗？",
  handoffLead:
    "新对话开始前将停止以下后台进程。新对话会得知已停止的进程，并可在需要时重新启动它们：",
  handoffConfirm: "继续并停止",
  dialogLead: "此对话有正在运行的后台进程。归档前将停止以下进程：",
  commandNote: "进程未完成的工作和日志可能会丢失。",
  cancel: "取消",
  confirm: "归档并停止",
  stopped: (names) => `已停止：${names}。恢复对话不会重新启动已停止的进程。`,
  stopFailedBoth: (stopped, remaining) =>
    `已停止：${stopped}。未能停止：${remaining}。对话未归档。`,
  stopFailedRemaining: (remaining) => `未能停止：${remaining}。对话未归档。`,
  stopFailedStopped: (stopped) => `已停止：${stopped}。对话未归档。`,
  piStopFailed: (stopped) =>
    stopped
      ? `已停止：${stopped}。无法确认智能体已停止。对话未归档。`
      : "无法确认智能体已停止。对话未归档。",
  commitFailed: (stopped) =>
    stopped
      ? `无法保存归档。已停止：${stopped}。对话未归档。`
      : "无法保存归档。对话未归档。",
  stateUnknown: "无法读取后台进程的状态。对话未归档。",
  inProgress: "此对话已在归档中。",
  dialogLeadWorkers:
    "此对话有尚未完成的智能体。归档前将停止它们，其工作会保留在分支和工作树中：",
  dialogLeadBoth:
    "此对话有正在运行的后台进程和尚未完成的智能体。归档前将全部停止：",
  workerNote: "智能体的工作会保留在分支和工作树中。恢复对话不会重新启动它们。",
  stoppedWorkers: (names: string) =>
    `已停止智能体：${names}。其工作会保留在分支和工作树中。恢复对话不会重新启动它们。`,
  stoppedBoth: (processes: string, workers: string) =>
    `已停止进程：${processes}。已停止智能体：${workers}；其工作会保留在分支和工作树中。恢复对话不会重新启动已停止的进程或智能体。`,
  workersSkipped: "未停止任何智能体。",
  workersUnknown: "无法读取智能体的状态。对话未归档。",
  workersUnknownLead: "你仍然可以归档，但不会停止任何智能体。",
  archiveAnyway: "仍然归档",
  workerChildren: (names: string) =>
    `智能体启动了会继续运行的其他任务：${names}。对话未归档。`,
  workerStopFailed: (stopped: string, remaining: string) =>
    stopped && remaining
      ? `已停止：${stopped}。未能停止智能体：${remaining}。对话未归档。`
      : remaining
        ? `未能停止智能体：${remaining}。对话未归档。`
        : `已停止：${stopped}。对话未归档。`,
});
