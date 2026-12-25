import { locale } from "../../../i18n";
import { spinoffStateText } from "../../spinoffState";

export default locale("zh-TW", spinoffStateText, {
  working: "工作中",
  awaitingInput: "終端機中有提示 · 正在等待主代理",
  idle: "已停止 · 正在等待主代理",
  waiting_parent: "正在等待主代理",
  handedOver: "已交給後續工作代理",
  waitingSuccessor: "等待後續工作代理",
  merged: "已合併",
  unmerged: "未合併",
  unmergedKept: "未合併 · 工作已保留",
  failed: "失敗",
  failedKept: "失敗 · 工作已保留",
  unknown: "狀態不明",
  roundWorking: (n) => `協助代理 · 第${n}輪進行中`,
  roundRefused: (n) => `協助代理 · 第${n}輪未啟動`,
  roundWaiting: (n) => `協助代理 · 共${n}輪 · 正在等待主代理`,
  roundDormant: (n) => `協助代理 · 共${n}輪 · 休息中`,
  workerOrdinal: (n) => `第${n}個工作代理`,
});
