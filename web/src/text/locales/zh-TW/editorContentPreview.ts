import { locale } from "../../../i18n";
import { editorContentPreviewText } from "../../editorContentPreview";

export default locale("zh-TW", editorContentPreviewText, {
  startPage: "起始頁",
  plain: "以一般文件顯示",
  special: "以起始頁顯示",
  checking: "正在檢查起始頁…",
  unavailable: "無法檢查起始頁。目前顯示一般預覽。",
  declined: "這個起始頁無法以頁面顯示。請修正這個欄位：",
  valid: "內容可以作為起始頁使用",
  guides: "目標指南",
  goalHint: "選擇目標，即可在下方查看指南。",
  when: "使用時機",
  what: "會做什麼",
  steps: "步驟",
  prompt: "起始請求",
  skill: "技能",
  name: "對話名稱",
  immediate: "請求會立即傳送",
  problems: {
    too_large: "起始頁超過32 KiB的大小上限。",
    invalid_utf8: "內容有編碼錯誤。",
    missing_frontmatter: "頁面缺少開頭的---和頁面資訊。",
    missing_frontmatter_end: "頁面資訊缺少結尾的---。",
    invalid_frontmatter: "頁面資訊中有不明欄位，或結構、值無效。",
    invalid_page_fields: "缺少某個頁面欄位，或其長度、數量超過上限。",
    invalid_goal_fields: "缺少某個目標欄位，或其值、長度、數量不符合規定。",
    invalid_step: "步驟是空的，或超過1024位元組。",
    invalid_skill: "不允許使用這個技能名稱。",
  },
});
