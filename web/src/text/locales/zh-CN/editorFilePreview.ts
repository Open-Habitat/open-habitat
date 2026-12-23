import { formatNumber, locale } from "../../../i18n";
import { editorFilePreviewText } from "../../editorFilePreview";

export default locale("zh-CN", editorFilePreviewText, {
  tableCaption: (rows, columns, separator, limit) =>
    `${formatNumber(rows)}行 · ${columns}列 · 分隔符：${{ semicolon: "分号", tab: "制表符", comma: "逗号" }[separator]}${limit ? ` · 显示前${formatNumber(limit)}行` : ""}`,
  inert:
    "预览不会运行脚本，也不会从网络获取任何内容。链接和使用相对路径的图片无法使用。",
});
