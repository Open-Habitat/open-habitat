import { locale } from "../../../i18n";
import { terminalsText } from "../../terminals";

export default locale("ja", terminalsText, {
  readFailed: "ターミナルの一覧を読み込めませんでした。",
  unverified: "ターミナルの情報を確認できませんでした。",
  shellEnded: "このターミナルはすでに終了しています。",
  shellLimit:
    "このワークスペースには、すでに16個のターミナルがあります。新しく開く前に、どれかを終了してください。",
  terminalLimit:
    "開いているターミナルが多すぎます。別のタブでどれかを閉じてください。",
  unavailable:
    "サーバーでターミナルを開けません。tmuxがないか、起動しませんでした。",
  workspaceMissing: "ワークスペースが見つかりませんでした。",
  session: "サインインが無効になりました。ページを再読み込みしてください。",
  failed: "ターミナルを開けませんでした。",
});
