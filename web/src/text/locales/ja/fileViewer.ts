import { locale } from "../../../i18n";
import { fileViewerText } from "../../fileViewer";

export default locale("ja", fileViewerText, {
  readOnly: "読み取り専用",
  lines: (from, to) => `${from}–${to}行目`,
  line: (n) => `${n}行目`,
  loading: "開いています…",
  back: "エディターに戻る",
  notReadable: "このファイルを読み取る権限がありません。",
  missing: "ファイルが見つかりません。",
  tooLarge: "ファイルが大きすぎるため表示できません。",
  unsupported: "このファイルは、テキストとしても画像としても表示できません。",
  unavailable:
    "ファイルを開けませんでした。しばらくしてからもう一度お試しください。",
  folderNotReadable: "このフォルダを読み取る権限がありません。",
  folderMissing: "フォルダが見つかりません。",
  folderUnsupported: "この項目はフォルダとして表示できません。",
  folderUnavailable:
    "フォルダを読み取れませんでした。しばらくしてからもう一度お試しください。",
  folderEmpty: "フォルダは空です。",
  folderIncomplete: "このフォルダには、表示されていない項目があります。",
});
