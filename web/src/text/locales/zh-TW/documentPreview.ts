import { formatNumber, locale } from "../../../i18n";
import { documentPreviewText } from "../../documentPreview";

export default locale("zh-TW", documentPreviewText, {
  failed: "無法預覽。請下載檔案，再用你自己的程式開啟。",
  opening: "正在開啟預覽…",
  page: (n) => `第${n}頁`,
  pageFailed: (n) => `無法顯示第${n}頁。請下載檔案，再用你自己的程式開啟。`,
  search: "在文件中搜尋",
  closeSearch: "關閉搜尋",
  searchField: "在文件中搜尋",
  searchPlaceholder: "搜尋文字",
  pageField: "頁碼",
  pageTotal: (total) => `/ ${formatNumber(total)}`,
  hitPosition: (current, total) =>
    `${formatNumber(current)} / ${formatNumber(total)}`,
  searching: (done, total) =>
    `正在搜尋頁面… ${formatNumber(done)} / ${formatNumber(total)}`,
  noText: "文件中沒有可搜尋的文字。",
  noHits: "沒有相符項目",
  previousHit: "上一個相符項目",
  nextHit: "下一個相符項目",
  sheets: "工作表",
  truncated: "工作表的列數或欄數較多，預覽沒有全部顯示。",
});
