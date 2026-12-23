import { locale } from "../../../i18n";
import { markdownRendererText } from "../../markdownRenderer";

export default locale("zh-TW", markdownRendererText, {
  copyCode: "複製程式碼",
  showSource: "顯示Markdown原始碼",
  showPreview: "顯示預覽",
  showAll: "顯示全部",
  showLess: "顯示較少",
  openInEditor: (path) => `在編輯器中開啟：${path}`,
  openAttachment: (name) => `開啟附件${name}`,
  attachment: "附件",
  lines: (from, to) => `，第${from}–${to}行`,
  line: (n) => `，第${n}行`,
  diagram: "圖表",
  diagramSource: "圖表原始碼",
  table: "表格",
});
