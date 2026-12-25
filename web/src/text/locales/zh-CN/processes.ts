import { locale } from "../../../i18n";
import { processesText } from "../../processes";

export default locale("zh-CN", processesText, {
  run: {
    working: "正在工作",
    idle: "等待你回应",
    waiting_parent: "正在等待主智能体",
    handedOver: "已交给后续工作智能体",
    waitingSuccessor: "等待后续工作智能体",
    merged: "已合并",
    unmerged: "未合并",
    unmergedKept: "未合并 · 工作已保留",
    failed: "失败",
    failedKept: "失败 · 工作已保留",
    unknown: "状态未知",
    cancelledKept: "已取消 · 工作已保留",
  },
  interruptedRestart: "因服务器重启而中断",
  interruptedStopped: "因智能体停止而中断",
  exit: {
    killed: "已停止",
    notStarted: "未能启动",
    lost: "已丢失",
    done: "已完成",
    crashed: "已崩溃",
    failed: "失败",
    waitTimeout: "等待超时",
    runFailed: "运行失败",
    checkIn: "中途检查",
    contextSize: "上下文大小通知",
    ended: "已结束",
  },
  status: {
    running: "正在运行",
    terminating: "正在停止…",
    terminate_timeout: "未能停止",
    killed: "已停止",
  },
});
