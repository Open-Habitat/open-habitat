import { locale } from "../../../i18n";
import { recapCardText } from "../../recapCard";

export default locale("ja", recapCardText, {
  failures: {
    no_message: "この会話にはまだメッセージがありません。",
    no_model: "要約に使える、サインイン済みのモデルが見つかりませんでした。",
    model_interactive_only:
      "要約は作成していません。このモデルはチャットのみに対応しています。「設定 › 要約」で、要約用に別のモデルを選べます。",
    capability_off:
      "要約は作成していません。サイトのルールにより、このモデルは一時停止中です。",
    model_error: "モデルが要約の依頼に応答しませんでした。",
    model_timeout: "モデルから時間内に応答がありませんでした。",
    model_incomplete: "モデルの応答が途中で切れました。",
    invalid_response: "モデルの応答から要約を作成できませんでした。",
    superseded: "要約ができる前に会話が先へ進みました。",
    busy: "前の要約をまだ作成しています。",
    write_failed: "要約を会話に保存できませんでした。",
    history_unavailable: "会話の履歴を読み取れませんでした。",
    command_unavailable: "エージェントで要約の機能を利用できませんでした。",
    controller_unavailable: "要約の作成中にエージェントとの接続が切れました。",
    outcome_unknown: "要約の結果がエージェントから届きませんでした。",
    not_written: "要約は会話に保存されていません。",
  },
  timeoutAction:
    "少し待ってからもう一度お試しください。何度も起こる場合は、設定で要約用に速いモデルを選んでください。",
  unavailable: "接続または操作を利用できません。",
  pending: "要約を作成しています。",
  label: "会話の要約",
  heading: "要約",
  refresh: "要約を更新",
  create: "要約を作成",
  settings: "要約の設定",
  dismiss: "要約を閉じる",
  creating: "要約を作成しています",
  next: "次",
  empty: "続ける前に、短い要約を作成できます。",
  unverifiable: "要約を確認できませんでした。ページを再読み込みしてください。",
  uncertain:
    "要約を作成できたかどうか不明です。ページを再読み込みして確認してください。",
  failed: "要約を作成できませんでした。",
  retry: "もう一度お試しください。",
});
