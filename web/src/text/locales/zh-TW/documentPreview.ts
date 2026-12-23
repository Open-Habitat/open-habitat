import { locale } from "../../../i18n";
import { documentPreviewText } from "../../documentPreview";

export default locale("zh-TW", documentPreviewText, {
  failed: "無法預覽。請下載檔案，再用你自己的程式開啟。",
  opening: "正在開啟預覽…",
  pages: (shown, total) => `預覽只顯示前${shown}頁，共${total}頁。`,
  page: (n) => `第${n}頁`,
  pageFailed: (n) => `無法顯示第${n}頁。請下載檔案，再用你自己的程式開啟。`,
  sheets: "工作表",
  truncated: "工作表的列數或欄數較多，預覽沒有全部顯示。",
});
