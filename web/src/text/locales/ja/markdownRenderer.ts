import { locale } from "../../../i18n";
import { markdownRendererText } from "../../markdownRenderer";

export default locale("ja", markdownRendererText, {
  copyCode: "コードをコピー",
  showSource: "Markdownのソースを表示",
  showPreview: "プレビューを表示",
  showAll: "すべて表示",
  showLess: "表示を減らす",
  openInEditor: (path) => `エディターで開く：${path}`,
  openAttachment: (name) => `添付ファイル「${name}」を開く`,
  attachment: "添付ファイル",
  lines: (from, to) => `、${from}–${to}行目`,
  line: (n) => `、${n}行目`,
  diagram: "図",
  diagramSource: "図のソース",
  table: "表",
});
