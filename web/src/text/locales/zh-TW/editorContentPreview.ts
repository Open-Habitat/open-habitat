import { locale } from "../../../i18n";
import { editorContentPreviewText } from "../../editorContentPreview";

export default locale("zh-TW", editorContentPreviewText, {
  startPage: "起始頁",
  plain: "顯示為普通文件",
  special: "顯示為起始頁",
  checking: "正在檢查起始頁…",
  unavailable: "無法檢查起始頁。目前顯示普通預覽。",
  declined: "無法將此起始頁顯示為頁面。請更正以下內容：",
  valid: "內容可以用作起始頁",
  guides: "目標指南",
  goalHint: "選擇一個目標，在下方檢視其指南。",
  when: "適用情形",
  what: "執行內容",
  steps: "步驟",
  prompt: "初始請求",
  skill: "技能",
  name: "對話名稱",
  immediate: "請求會立即傳送",
  problems: {
    too_large: "起始頁超過了32 KiB的大小上限。",
    invalid_utf8: "內容存在編碼錯誤。",
    missing_frontmatter: "頁面開頭缺少---和頁面資訊。",
    missing_frontmatter_end: "頁面資訊末尾缺少---。",
    invalid_frontmatter: "頁面資訊包含未知欄位，或者結構或值無效。",
    invalid_page_fields: "缺少某個頁面欄位，或者其長度或數量超過上限。",
    invalid_goal_fields: "缺少某個目標欄位，或者其值、長度或數量不符合要求。",
    invalid_step: "步驟為空或超過1024位元組。",
    invalid_skill: "技能名稱不符合要求。",
  },
});
