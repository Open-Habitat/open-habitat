import { locale } from "../../../i18n";
import { capacityRefusalText } from "../../capacityRefusal";

export default locale("zh-TW", capacityRefusalText, {
  installation: (limit, n) =>
    `管理員設定的上限是${limit}個對話同時工作，目前已有${n}個在工作。`,
  own: (limit, n) =>
    `管理員為你設定的上限是${limit}個對話同時工作，目前已有${n}個在工作。`,
  server: (limit, n) =>
    `伺服器的上限是${limit}個對話同時工作，目前已有${n}個在工作。`,
  scope:
    "這個上限計算的是同時工作的對話，不是開啟的對話。休息中的對話不佔名額。",
  stillFull: "你已重試：名額還是滿的。",
  who: "哪些對話佔用了名額？",
  changeLimitAdmin: "變更上限（管理員）",
  changeLimit: "變更上限",
  room: "現在有名額了",
  roomText: (n, limit) =>
    `有${n}個對話在工作；你的上限是${limit}個。你的訊息已保留。`,
  start: "開始對話",
  windowTitle: (n, limit) => `目前工作中 · ${n}/${limit}`,
  windowLabel: "目前工作中",
  windowDesc:
    "對話在回合進行中、等待你回答，或它啟動的背景處理程序還在執行時，都會佔用名額。已停止的對話會從你的下一則訊息繼續。",
  thisWorkspace: (name, n) => `${name}（這個工作區） · ${n}`,
  workspace: (name, n) => `${name} · ${n}`,
  otherPlace: "其他位置",
  inWorkspace: (name, n) => `${name}：${n}`,
  unknown: "狀態不確定",
  stopTurn: "停止本回合",
  stopProcess: "停止處理程序",
  stop: "停止",
  stopping: "正在停止…",
  stopped: "已停止 · 名額已釋出",
  stopFailed: "無法確認是否已停止。",
  done: "完成",
});
