import { formatNumber, locale } from "../../../i18n";
import { documentPreviewText } from "../../documentPreview";

export default locale("ja", documentPreviewText, {
  failed:
    "プレビューを表示できませんでした。ファイルをダウンロードして、対応するアプリで開いてください。",
  opening: "プレビューを開いています…",
  page: (n) => `${n}ページ`,
  pageFailed: (n) =>
    `${n}ページ目を表示できませんでした。ファイルをダウンロードして、対応するアプリで開いてください。`,
  search: "文書内を検索",
  closeSearch: "検索を閉じる",
  searchField: "文書内を検索",
  searchPlaceholder: "テキストを検索",
  pageField: "ページ番号",
  pageTotal: (total) => `/ ${formatNumber(total)}`,
  hitPosition: (current, total) =>
    `${formatNumber(current)} / ${formatNumber(total)}`,
  searching: (done, total) =>
    `ページを検索中… ${formatNumber(done)} / ${formatNumber(total)}`,
  noText: "検索できるテキストが文書にありません。",
  noHits: "一致なし",
  previousHit: "前の一致",
  nextHit: "次の一致",
  sheets: "シート",
  truncated:
    "このシートには、プレビューに表示されていない行または列があります。",
});
