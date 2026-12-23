import { locale } from "../../../i18n";
import { viewPanelText } from "../../viewPanel";

export default locale("zh-TW", viewPanelText, {
  frame: (title) => `代理的檢視：${title}`,
  restoreSplit: "恢復並排顯示",
  restoreSplitHint: "將對話恢復到檢視旁邊",
  expand: "在整個視窗中顯示檢視",
  close: "關閉檢視",
  panel: (title) => `檢視：${title}`,
  failed: "無法開啟檢視。它可能已被移除，或者連線已斷開。",
  opening: "正在開啟檢視…",
  navigationBlocked: "檢視試圖開啟另一個頁面",
  embedBlocked: "檢視試圖嵌入無法顯示的頁面",
  reopen: "重新開啟檢視",
  showConversation: "顯示對話",
  showConversationState: (label) => `顯示對話：${label}`,
  newReply: "新回覆",
  showConversationHint: "在檢視旁邊顯示對話",
  conversation: "對話",
  backTo: (title) => `返回：${title}`,
  editor: "編輯器",
  browser: "瀏覽器",
  width: "窗格寬度",
  pixels: (n) => `${n}畫素`,
  dragHint: "拖動可調整寬度。也可使用方向鍵調整，雙擊可重置。",
});
