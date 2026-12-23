import { locale } from "../../../i18n";
import { markdownRendererText } from "../../markdownRenderer";

export default locale("zh-CN", markdownRendererText, {
  copyCode: "复制代码",
  showSource: "显示Markdown源码",
  showPreview: "显示预览",
  showAll: "显示全部",
  showLess: "收起",
  openInEditor: (path) => `在编辑器中打开：${path}`,
  openAttachment: (name) => `打开附件${name}`,
  attachment: "附件",
  lines: (from, to) => `，第${from}–${to}行`,
  line: (n) => `，第${n}行`,
  diagram: "图表",
  diagramSource: "图表源码",
  table: "表格",
});
