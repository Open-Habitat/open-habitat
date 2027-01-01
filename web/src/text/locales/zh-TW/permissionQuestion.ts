import { locale } from "../../../i18n";
import { permissionQuestionText } from "../../permissionQuestion";

export default locale("zh-TW", permissionQuestionText, {
  asks: "代理請求你允許",
  onAccount: (provider, address) => `使用${provider}帳號${address}`,
  allow: "允許",
  deny: "不允許",
  stop: "停止代理",
  technical: "技術呼叫內容",
  preview: "待確認的文字",
  scrollPreview: "在文字框內捲動以閱讀其餘內容。",
  warnings: {
    format:
      "這裡顯示的是訊息的原始文字。收件者看到的格式、連結和圖片可能不同。",
    mentions: "訊息中提及了他人。此預覽不會顯示誰會收到通知。",
    attachments: "這裡不會顯示附件或嵌入內容。",
    omitted: "這裡未顯示部分內容或詳細資料。",
    original: "這裡不會顯示原始內容及其附件。",
    draft: "這是上次讀取的草稿。傳送前，草稿仍可能變更。",
    shorter: "文字太長，無法完整顯示。這裡未顯示結尾。",
    characters: "看不見的字元和影響閱讀順序的字元已標出。",
    summary: "標題、帳號資料或操作說明已縮短。",
  },
  waiting: "代理正在等待你允許",
  headerWaiting: "等待你允許",
  allowed: "你已允許",
  denied: "你未允許",
  unavailable: "你無法在這個畫面回答。",
});
