import { locale } from "../../../i18n";
import { capacityRefusalText } from "../../capacityRefusal";

export default locale("zh-TW", capacityRefusalText, {
  installation: (limit, n) =>
    `管理員設定的上限為${limit}個對話同時工作，目前已有${n}個正在工作。`,
  own: (limit, n) =>
    `管理員為你設定的上限為${limit}個對話同時工作，目前已有${n}個正在工作。`,
  server: (limit, n) =>
    `伺服器的上限為${limit}個對話同時工作，目前已有${n}個正在工作。`,
  scope:
    "此上限只計算同時工作的對話，而不是開啟的對話。處於空閒狀態的對話不占用名額。",
  stillFull: "你已重試：名額仍然已滿。",
  who: "哪些對話占用了名額？",
  changeLimitAdmin: "變更上限（管理員）",
  changeLimit: "變更上限",
  room: "現在有空餘名額",
  roomText: (n, limit) =>
    `有${n}個對話正在工作；你的上限為${limit}個。你的訊息已保留。`,
  start: "開始對話",
  windowTitle: (n, limit) => `正在工作 · ${n}/${limit}`,
  windowLabel: "正在工作",
  windowDesc:
    "對話在以下情況下占用名額：本回合尚未結束、正在等待你的回答，或其啟動的背景處理程序仍在執行。已停止的對話會從你的下一則訊息繼續。",
  thisWorkspace: (name, n) => `${name}（此工作區） · ${n}`,
  workspace: (name, n) => `${name} · ${n}`,
  otherPlace: "其他位置",
  inWorkspace: (name, n) => `${name}：${n}`,
  unknown: "狀態不確定",
  stopTurn: "停止本回合",
  stopProcess: "停止處理程序",
  stop: "停止",
  stopping: "正在停止…",
  stopped: "已停止 · 名額已釋放",
  stopFailed: "無法確認是否已停止。",
  done: "完成",
});
