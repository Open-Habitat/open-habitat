import { locale } from "../../../i18n";
import { bashToolCardText } from "../../bashToolCard";

export default locale("ja", bashToolCardText, {
  lines: (n) => `${n}行`,
  firstLineOnly: "最初の行のみ",
  showAll: "コマンド全体を表示",
  copied: "コマンドをコピーしました",
  copy: "コマンドをコピー",
});
