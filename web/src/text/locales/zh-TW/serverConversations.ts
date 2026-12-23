import { locale } from "../../../i18n";
import { serverConversationsText } from "../../serverConversations";

export default locale("zh-TW", serverConversationsText, {
  lead: "上限計算的是同時工作的對話，不是開啟中的對話。休息中的對話不佔名額。回合進行中、等待回答，或對話啟動的背景處理程序仍在執行時，對話會佔用一個名額。達到上限的人可以看到哪些對話佔用了名額，並停止其中一個。",
  memory: "記憶體",
  memoryDesc: (child) => `每個工作中的對話大約使用${child}。`,
  capacity: (total, free) => `共${total} · 可用${free}`,
  memoryUnknownDesc: (child) =>
    `無法讀取伺服器的記憶體。每個工作中的對話大約使用${child}。`,
  meter: (used, worst, total) =>
    `目前使用${used}，如果每個人都用到上限則為${worst} / ${total}`,
  usedNow: "整台伺服器目前使用",
  worst: "如果每個人都用到上限",
  conversations: (n) => `${n}個對話`,
  over: "所有上限加起來超過伺服器的記憶體。這些對話不會全部同時工作，但萬一同時工作，記憶體就會用完。",
  perPerson: "每人上限",
  perPersonDesc: "沒有專屬上限的人都適用。",
  overHostDefault: (n) => `高於伺服器本身的預設值${n}：請確認記憶體足夠。`,
  unit: "個對話",
  people: "使用者",
  person: "使用者",
  limit: "上限",
  usesDefault: "預設",
  ownLimit: "專屬上限",
  personLimit: (name) => `上限：${name}`,
  toDefault: (limit) => `還原為預設值（${limit}）`,
  toDefaultFor: (name, limit) => `還原為預設值（${limit}）：${name}`,
  saving: "正在儲存…",
  unavailable: "無法讀取上限。",
  refused: "上限沒有變更。",
  uncertain: "無法確認變更。請重新載入頁面，查看目前生效的上限。",
});
