import { locale } from "../../../i18n";
import { documentPreviewText } from "../../documentPreview";

export default locale("ja", documentPreviewText, {
  failed:
    "プレビューを表示できませんでした。ファイルをダウンロードして、対応するアプリで開いてください。",
  opening: "プレビューを開いています…",
  pages: (shown, total) =>
    `全${total}ページのうち、最初の${shown}ページを表示しています。`,
  page: (n) => `${n}ページ`,
  pageFailed: (n) =>
    `${n}ページ目を表示できませんでした。ファイルをダウンロードして、対応するアプリで開いてください。`,
  sheets: "シート",
  truncated:
    "このシートには、プレビューに表示されていない行または列があります。",
});
