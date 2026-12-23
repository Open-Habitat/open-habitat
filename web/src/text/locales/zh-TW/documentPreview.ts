import { locale } from "../../../i18n";
import { documentPreviewText } from "../../documentPreview";

export default locale("zh-TW", documentPreviewText, {
  failed: "預覽失敗。請下載檔案，並用你自己的程式開啟。",
  opening: "正在開啟預覽…",
  pages: (shown, total) => `預覽顯示前${shown}頁，共${total}頁。`,
  page: (n) => `第${n}頁`,
  pageFailed: (n) => `無法顯示第${n}頁。請下載檔案，並用你自己的程式開啟。`,
  sheets: "工作表",
  truncated: "工作表的行數或列數超出了預覽的顯示範圍。",
});
