import { locale } from "../../../i18n";
import { viewPanelText } from "../../viewPanel";

export default locale("zh-TW", viewPanelText, {
  frame: (title) => `代理的檢視畫面：${title}`,
  restoreSplit: "回到並排顯示",
  restoreSplitHint: "把對話放回檢視畫面旁邊",
  expand: "檢視畫面佔滿整個視窗",
  close: "關閉檢視畫面",
  panel: (title) => `檢視畫面：${title}`,
  failed: "無法開啟檢視畫面。它可能已被移除，或連線已中斷。",
  opening: "正在開啟檢視畫面…",
  navigationBlocked: "檢視畫面嘗試開啟另一個頁面",
  embedBlocked: "檢視畫面嘗試嵌入無法顯示的頁面",
  reopen: "重新開啟檢視畫面",
  showConversation: "顯示對話",
  showConversationState: (label) => `顯示對話：${label}`,
  newReply: "新回覆",
  showConversationHint: "在檢視畫面旁邊顯示對話",
  conversation: "對話",
  backTo: (title) => `返回：${title}`,
  editor: "編輯器",
  browser: "瀏覽器",
  width: "窗格寬度",
  pixels: (n) => `${n}像素`,
  dragHint: "拖曳可調整寬度。也可以用方向鍵調整，按兩下即可重設。",
});
