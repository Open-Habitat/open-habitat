import { locale } from "../../../i18n";
import { sideAnswerText } from "../../sideAnswer";

export default locale("ja", sideAnswerText, {
  label: "補足回答",
  private: "エージェントには見えません",
  close: "補足回答を閉じる",
  region: "質問と回答",
  ask: "横で質問",
  askMore: "別のことを横で質問",
  hint: "補足の質問です。回答はこの欄の上に表示され、作業は中断されません。",
  cancel: "キャンセル",
  working: "回答を探しています",
  failedTitle: "回答を受け取れませんでした",
  failedBody:
    "モデルのサーバーが応答しませんでした。質問は保存されており、元の作業は中断されていません。",
  retry: "再試行",
  sees: "最近の会話を参照します。進行中の作業は参照せず、ファイルも変更しません。Claude のサブスクリプションではファイルを読み込めません。",
  limited: "回答は会話の最近の部分に基づいています。",
  gone: "閉じると消えます",
  toDraft: "メッセージ欄へ入れる",
  toDraftLine: (line: string) => `考慮してください：「${line}」`,
  closed: "補足回答を閉じました。",
  reopen: "もう一度開く",
  command: "aside",
  commandAlt: "sivu",
  commandDescription: "作業の横で1つ質問します。",
  unavailable: "「横で質問」はエージェントが作業しているときに使えます。",
  busy: "回答はまだ届いていません。",
});
