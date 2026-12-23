import { locale } from "../../../i18n";
import { documentPreviewText } from "../../documentPreview";

export default locale("zh-CN", documentPreviewText, {
  failed: "预览失败。请下载文件，并用你自己的程序打开。",
  opening: "正在打开预览…",
  pages: (shown, total) => `预览显示前${shown}页，共${total}页。`,
  page: (n) => `第${n}页`,
  pageFailed: (n) => `无法显示第${n}页。请下载文件，并用你自己的程序打开。`,
  sheets: "工作表",
  truncated: "工作表的行数或列数超出了预览的显示范围。",
});
