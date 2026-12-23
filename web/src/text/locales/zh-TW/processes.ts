import { locale } from "../../../i18n";
import { processesText } from "../../processes";

export default locale("zh-TW", processesText, {
  run: {
    working: "正在工作",
    idle: "等待你回應",
    waiting_parent: "正在等待主代理",
    merged: "已合併",
    unmerged: "未合併",
    unmergedKept: "未合併 · 工作已保留",
    failed: "失敗",
    failedKept: "失敗 · 工作已保留",
    unknown: "狀態未知",
    cancelledKept: "已取消 · 工作已保留",
  },
  interruptedRestart: "因伺服器重啟而中斷",
  interruptedStopped: "因代理停止而中斷",
  exit: {
    killed: "已停止",
    notStarted: "未能啟動",
    lost: "已丟失",
    done: "已完成",
    crashed: "已崩潰",
    failed: "失敗",
    waitTimeout: "等待超時",
    runFailed: "執行失敗",
    checkIn: "中途檢查",
    ended: "已結束",
  },
  status: {
    running: "正在執行",
    terminating: "正在停止…",
    terminate_timeout: "未能停止",
    killed: "已停止",
  },
});
