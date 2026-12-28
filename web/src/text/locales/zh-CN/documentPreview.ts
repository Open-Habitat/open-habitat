import { formatNumber, locale } from "../../../i18n";
import { documentPreviewText } from "../../documentPreview";

export default locale("zh-CN", documentPreviewText, {
  failed: "预览失败。请下载文件，并用你自己的程序打开。",
  opening: "正在打开预览…",
  page: (n) => `第${n}页`,
  pageFailed: (n) => `无法显示第${n}页。请下载文件，并用你自己的程序打开。`,
  search: "在文档中搜索",
  closeSearch: "关闭搜索",
  searchField: "在文档中搜索",
  searchPlaceholder: "搜索文本",
  pageField: "页码",
  pageTotal: (total) => `/ ${formatNumber(total)}`,
  hitPosition: (current, total) =>
    `${formatNumber(current)} / ${formatNumber(total)}`,
  searching: (done, total) =>
    `正在搜索页面… ${formatNumber(done)} / ${formatNumber(total)}`,
  noText: "文档中没有可搜索的文本。",
  noHits: "没有匹配项",
  previousHit: "上一个匹配项",
  nextHit: "下一个匹配项",
  sheets: "工作表",
  truncated: "工作表的行数或列数超出了预览的显示范围。",
});
