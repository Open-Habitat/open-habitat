import { formatNumber, locale } from "../../../i18n";
import { editorFilePreviewText } from "../../editorFilePreview";

export default locale("zh-TW", editorFilePreviewText, {
  tableCaption: (rows, columns, separator, limit) =>
    `${formatNumber(rows)}行 · ${columns}列 · 分隔符：${{ semicolon: "分號", tab: "製表符", comma: "逗號" }[separator]}${limit ? ` · 顯示前${formatNumber(limit)}行` : ""}`,
  inert:
    "預覽不會執行指令碼，也不會從網路獲取任何內容。連結和使用相對路徑的圖片無法使用。",
});
