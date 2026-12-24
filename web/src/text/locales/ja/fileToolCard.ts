import { locale } from "../../../i18n";
import { fileToolCardText } from "../../fileToolCard";

export default locale("ja", fileToolCardText, {
  change: (n) => `⋯ 変更${n}`,
  failed: "ツールが失敗しました。",
  copyContent: "内容をコピー",
  removed: "削除：",
  added: "追加：",
  copyNewText: "新しいテキストをコピー",
  copyNewTexts: "新しいテキストをすべてコピー",
  copyDiff: "差分をコピー",
  lines: (n) => `${n}行`,
  newFile: (n) => `新規 · ${n}行`,
});
