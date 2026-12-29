import { locale } from "../../../i18n";
import { processArchiveText } from "../../processArchive";

export default locale("zh-CN", processArchiveText, {
  dialogTitle: "要归档此对话吗？",
  handoffTitle: "要在新对话中继续吗？",
  handoffLead:
    "新对话开始前将停止以下后台进程。Taskfleet 运行会自动迁移到新对话。新对话会得知已停止的进程，并可在需要时重新启动它们：",
  handoffConfirm: "继续并停止",
  dialogLead: "此对话有正在运行的后台进程。归档前将停止以下进程：",
  sharingLead: "归档前将结束共享。以下人员将失去访问权限或邀请：",
  participantJoined: "已加入对话",
  participantInvited: "已受邀，尚未加入",
  sharingNote: "恢复对话不会恢复参与者或邀请。",
  commandNote: "进程未完成的工作和日志可能会丢失。",
  processRestoreNote: "恢复对话不会重新启动已停止的进程。",
  showCommand: "显示命令",
  processLost: "停止后，它未完成的工作和日志会丢失。",
  processWaitOther:
    "这只是在等待另一个对话中的 Taskfleet 运行。停止后，等待会结束；该运行仍留在原对话中，不会移动。",
  processWaitUnknown:
    "无法确定它是否只是在等待。如果它还做其他事，未完成的工作和日志会丢失；如果只是在等待，则不会丢失任何内容。",
  cancel: "取消",
  confirm: "归档并停止",
  confirmSharing: "归档并结束共享",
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
  dialogLeadWorkers: "此对话有尚未完成的智能体。归档前将停止它们：",
  dialogLeadBoth:
    "此对话有正在运行的后台进程和尚未完成的智能体。归档前将全部停止：",
  dialogLeadHelpers:
    "此对话有一个协助智能体正在进行一轮工作。归档前将停止这一轮：",
  dialogLeadProcessesAndHelpers:
    "此对话有正在运行的后台进程，并有一个协助智能体正在进行一轮工作。归档前将停止这些进程并中断协助智能体的这一轮：",
  dialogLeadWorkersAndHelpers:
    "此对话有尚未完成的工作智能体，并有一个协助智能体正在进行一轮工作。归档前将停止工作智能体并中断协助智能体的这一轮：",
  dialogLeadAll:
    "此对话有正在运行的后台进程、尚未完成的工作智能体和正在进行一轮工作的协助智能体。归档前将停止这些进程和工作智能体，并中断协助智能体的这一轮：",
  workerNote: "智能体的工作会保留在分支和工作树中。恢复对话不会重新启动它们。",
  helperNote:
    "协助智能体、其会话和未提交的更改都会保留；其工作会保留在分支和工作树中。恢复对话不会开始新的一轮。",
  workerHelperNote:
    "工作智能体和协助智能体的工作会保留在分支和工作树中。协助智能体、其会话和未提交的更改都会保留。恢复对话不会重新启动工作智能体，也不会开始新的一轮协助工作。",
  stoppedWorkers: (names: string) =>
    `已停止智能体：${names}。其工作会保留在分支和工作树中。恢复对话不会重新启动它们。`,
  stoppedHelpers: (names: string) =>
    `已停止协助智能体的一轮：${names}。协助智能体、其会话和未提交的更改都已保留；其工作会保留在分支和工作树中。恢复对话不会开始新的一轮。`,
  stoppedBoth: (processes: string, workers: string) =>
    `已停止进程：${processes}。已停止智能体：${workers}；其工作会保留在分支和工作树中。恢复对话不会重新启动已停止的进程或智能体。`,
  sharingEnded: (names: string) =>
    `已结束共享：${names}。恢复对话不会恢复参与者或邀请。`,
  workersSkipped: "未停止任何智能体。",
  workersUnknown: "无法读取智能体的状态。对话未归档。",
  workersUnknownLead: "你仍然可以归档，但不会停止任何智能体。",
  archiveAnyway: "仍然归档",
  workerStarted: (n: number) => `还启动了 ${n} 个智能体，它们也会停止`,
  workerStopFailed: (stopped: string, remaining: string) =>
    stopped && remaining
      ? `已停止：${stopped}。未能停止：${remaining}。对话未归档。`
      : remaining
        ? `未能停止：${remaining}。对话未归档。`
        : `已停止：${stopped}。对话未归档。`,
});
