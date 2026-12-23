import { locale } from "../../../i18n";
import { spinoffStateText } from "../../spinoffState";

export default locale("zh-TW", spinoffStateText, {
  working: "正在工作",
  awaitingInput: "終端機中有提示待處理 · 等待主代理",
  idle: "已停止 · 等待主代理",
  waiting_parent: "等待主代理",
  merged: "已合併",
  unmerged: "未合併",
  unmergedKept: "未合併 · 工作已保留",
  failed: "失敗",
  failedKept: "失敗 · 工作已保留",
  unknown: "狀態未知",
  roundWorking: (n) => `協助代理 · 第${n}輪正在進行`,
  roundRefused: (n) => `協助代理 · 第${n}輪未啟動`,
  roundWaiting: (n) => `協助代理 · 共${n}輪 · 等待主代理`,
  roundDormant: (n) => `協助代理 · 共${n}輪 · 正在休眠`,
});
