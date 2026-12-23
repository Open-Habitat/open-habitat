import { formatNumber, locale } from "../../../i18n";
import { attachmentPreviewText } from "../../attachmentPreview";

const one = (n: number) =>
  formatNumber(n, { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export default locale("zh-CN", attachmentPreviewText, {
  size: (bytes) =>
    bytes < 1024
      ? `${bytes} B`
      : bytes < 1024 * 1024
        ? `${one(bytes / 1024)} KB`
        : `${one(bytes / 1024 / 1024)} MB`,
  file: "文件",
  notUtf8: "此文件不是UTF-8文本。请下载后用你自己的程序打开。",
  type: "类型",
  sizeLabel: "大小",
  counting: "正在计算…",
  unknown: "未知",
  close: "关闭",
  moreInArchive: (n) => `以及另外${n}个文件。无法从压缩包中打开单个文件。`,
  notFromArchive: "无法从压缩包中打开单个文件。",
  opening: "正在打开预览…",
  download: "下载",
  openOriginal: "打开原文件",
});
