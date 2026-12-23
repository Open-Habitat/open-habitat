import { locale } from "../../../i18n";
import { serverConversationsText } from "../../serverConversations";

export default locale("zh-TW", serverConversationsText, {
  lead: "此上限針對同時工作的對話數，而不是已開啟的對話數。休眠的對話不占用名額。當對話的某一回合正在進行、正在等待回答，或由它啟動的背景處理程序仍在執行時，該對話會占用一個名額。達到上限的人可以看到哪些對話占用了名額，並可以停止其中一個。",
  memory: "記憶體",
  memoryDesc: (child) => `每個正在工作的對話約占用${child}。`,
  capacity: (total, free) => `共${total} · 可用${free}`,
  memoryUnknownDesc: (child) =>
    `無法讀取伺服器的記憶體資訊。每個正在工作的對話約占用${child}。`,
  meter: (used, worst, total) =>
    `目前已使用${used}；如果每個人都用滿上限，則為${worst} / ${total}`,
  usedNow: "整個伺服器目前已使用",
  worst: "如果每個人都用滿上限",
  conversations: (n) => `${n}個對話`,
  over: "所有上限加起來超過了伺服器的記憶體。這些對話通常不會同時工作，但如果同時工作，記憶體就會耗盡。",
  perPerson: "每人上限",
  perPersonDesc: "適用於沒有單獨設定上限的人。",
  overHostDefault: (n) => `高於伺服器自身的預設值${n}：請確保記憶體充足。`,
  unit: "個對話",
  people: "人員",
  person: "人員",
  limit: "上限",
  usesDefault: "預設",
  ownLimit: "單獨上限",
  personLimit: (name) => `上限：${name}`,
  toDefault: (limit) => `恢復為預設值（${limit}）`,
  toDefaultFor: (name, limit) => `恢復為預設值（${limit}）：${name}`,
  saving: "正在儲存…",
  unavailable: "無法讀取上限。",
  refused: "上限未變更。",
  uncertain: "無法確認變更。請重新載入頁面，檢視目前生效的上限。",
});
