import { formatNumber, locale } from "../../../i18n";
import { attachmentPreviewText } from "../../attachmentPreview";

const one = (n: number) =>
  formatNumber(n, { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export default locale("ja", attachmentPreviewText, {
  size: (bytes) =>
    bytes < 1024
      ? `${bytes} B`
      : bytes < 1024 * 1024
        ? `${one(bytes / 1024)} KB`
        : `${one(bytes / 1024 / 1024)} MB`,
  file: "ファイル",
  notUtf8:
    "このファイルはUTF-8のテキストではありません。ダウンロードして、自分のアプリで開いてください。",
  type: "種類",
  sizeLabel: "サイズ",
  counting: "計算しています…",
  unknown: "不明",
  close: "閉じる",
  moreInArchive: (n) =>
    `ほか${n}個のファイル。アーカイブ内のファイルを個別に開くことはできません。`,
  notFromArchive: "アーカイブ内のファイルを個別に開くことはできません。",
  opening: "プレビューを開いています…",
  download: "ダウンロード",
  openOriginal: "元のファイルを開く",
});
