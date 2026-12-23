import { formatNumber, locale } from "../../../i18n";
import { attachmentPreviewText } from "../../attachmentPreview";

const one = (n: number) =>
  formatNumber(n, { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export default locale("zh-TW", attachmentPreviewText, {
  size: (bytes) =>
    bytes < 1024
      ? `${bytes} B`
      : bytes < 1024 * 1024
        ? `${one(bytes / 1024)} KB`
        : `${one(bytes / 1024 / 1024)} MB`,
  file: "檔案",
  notUtf8: "這個檔案不是UTF-8文字檔。請下載後用自己的程式開啟。",
  type: "類型",
  sizeLabel: "大小",
  counting: "正在計算…",
  unknown: "不明",
  close: "關閉",
  moreInArchive: (n) => `以及另外${n}個檔案。無法單獨開啟壓縮檔中的檔案。`,
  notFromArchive: "無法單獨開啟壓縮檔中的檔案。",
  opening: "正在開啟預覽…",
  download: "下載",
  openOriginal: "開啟原始檔案",
});
