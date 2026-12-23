import { formatNumber, locale } from "../../../i18n";
import { editorFilePreviewText } from "../../editorFilePreview";

export default locale("zh-TW", editorFilePreviewText, {
  tableCaption: (rows, columns, separator, limit) =>
    `${formatNumber(rows)}列 · ${columns}欄 · 分隔符號：${{ semicolon: "分號", tab: "Tab字元", comma: "逗號" }[separator]}${limit ? ` · 顯示前${formatNumber(limit)}列` : ""}`,
  inert:
    "預覽不會執行指令碼，也不會從網路載入任何內容。連結和相對路徑的圖片無法使用。",
});
