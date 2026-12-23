import { locale } from "../../../i18n";
import { switcherText } from "../../switcher";

export default locale("zh-TW", switcherText, {
  dialog: "搜尋對話",
  placeholder: "搜尋對話",
  door: "搜尋對話",
  recent: "最近開啟",
  previous: "上一個",
  archived: "已封存",
  continueSearch: (q) => `繼續搜尋：「${q}」`,
  more: (n) => `+${n}條結果`,
  moreLabel: (n, open) => (open ? "隱藏其他結果" : `顯示其他${n}條結果`),
  empty: (q) =>
    `名稱和訊息中都沒有「${q}」的搜尋結果。請嘗試更短的詞，或只輸入詞的開頭。`,
  building: (indexed, total) =>
    `訊息搜尋正在準備：已讀取${indexed}/${total}個對話。所有名稱均已可搜尋。`,
  unavailable:
    "訊息搜尋目前沒有回應。名稱仍可搜尋，下次按鍵時會重新嘗試搜尋訊息。",
  who: { user: "你", assistant: "代理" },
  ago: (days) => (days <= 0 ? "今天" : days === 1 ? "昨天" : `${days}天前`),
  foot: (enter) =>
    `↑↓ 選擇 · → 更多結果 · ← 隱藏 · ${enter} 開啟到該句 · Esc 關閉`,
  jump: (q, who, ago) => `搜尋結果「${q}」 · ${who}，${ago}`,
  jumpSearching: (q) => `正在對話的更早部分查詢「${q}」…`,
  jumpMissing: (q) => `在對話中沒有找到「${q}」。它可能位於另一個分支。`,
  jumpBack: (mod) => `${mod} 繼續搜尋`,
  close: "關閉",
});
