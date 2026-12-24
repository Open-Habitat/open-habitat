import { formatNumber, locale } from "../../../i18n";
import { composerBuiltinsText } from "../../composerBuiltins";

export default locale("ja", composerBuiltinsText, {
  compact: "以前のメッセージを要約して、会話のコンテキストを空けます。",
  new: "このワークスペースで新しい会話を開きます。",
  reload: "Piのスキル、拡張機能、指示を読み込み直します。",
  reloadBusy:
    "再読み込みできるのは、エージェントがメッセージを待っているときです。",
  reloadPending: "Piを再読み込みしています…",
  reloadStopped: "この会話ではPiが動作していません。",
  reloadTrust:
    "このワークスペースが信頼済みか確認できませんでした。新しい会話を開始してください。",
  reloadUnavailable: "Piは再読み込みされませんでした。もう一度試せます。",
  reloadUnknown: "Piが再読み込みされたか確認できませんでした。",
  reloadJobs: "Piを再読み込みしますか？",
  reloadJobsDetail:
    "実行中のバックグラウンド処理は停止します。この会話は残ります。",
  reloadConfirm: "処理を停止して再読み込み",
  reloadCancel: "キャンセル",
  busy: "圧縮できるのは、エージェントがメッセージを待っているときです。",
  compacting: "エージェントはすでに会話を圧縮しています。",
  unavailable: "現在、圧縮は利用できません。",
  instructionsLong: (limit: number) =>
    `圧縮の指示を${formatNumber(limit)}文字以内に短くしてください。`,
  instructionsInvalid:
    "圧縮の指示から、目に見えない制御文字を削除してください。",
});
