import { locale } from "../../../i18n";
import { processesText } from "../../processes";

export default locale("zh-TW", processesText, {
  run: {
    working: "工作中",
    idle: "等待你回應",
    waiting_parent: "正在等待主代理",
    handedOver: "已交給後續工作代理",
    waitingSuccessor: "等待後續工作代理",
    merged: "已合併",
    unmerged: "未合併",
    unmergedKept: "未合併 · 工作已保留",
    failed: "失敗",
    failedKept: "失敗 · 工作已保留",
    unknown: "狀態不明",
    cancelledKept: "已取消 · 工作已保留",
  },
  interruptedRestart: "因伺服器重新啟動而中斷",
  interruptedStopped: "因代理停止而中斷",
  exit: {
    killed: "已停止",
    notStarted: "未啟動",
    lost: "已失去聯繫",
    done: "完成",
    crashed: "異常終止",
    failed: "失敗",
    waitTimeout: "等待逾時",
    runFailed: "執行失敗",
    checkIn: "中途回報",
    contextSize: "上下文大小通知",
    ended: "已結束",
  },
  status: {
    running: "執行中",
    terminating: "正在停止…",
    terminate_timeout: "沒有停止",
    killed: "已停止",
  },
});
