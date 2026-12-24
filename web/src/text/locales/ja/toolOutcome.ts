import { locale } from "../../../i18n";
import { toolOutcomeActionText, toolOutcomeText } from "../../toolOutcome";

export default locale("ja", toolOutcomeText, {
  microsoft_not_allowed:
    "あなたの設定でエージェントに許可していない操作のため、Microsoftには何も送信していません。",
  microsoft_not_granted:
    "組織がMicrosoftでこの操作を許可していないため、何も送信していません。",
  microsoft_sign_in_required:
    "Microsoftにもう一度サインインする必要があるため、Microsoftには何も送信していません。",
  microsoft_write_unknown:
    "Microsoftから変更の確認が得られませんでした。変更は反映されているかもしれません。もう一度試す前に結果を確認してください。",
  microsoft_read_failed: "Microsoftからデータを取得できませんでした。",
  microsoft_start_failed:
    "Microsoftのツールを起動できませんでした。「設定 › エージェント用データ」でアカウントの接続を確認してください。",
  microsoft_queue_full: "Microsoft接続のリクエストのキューがいっぱいです。",
  signal_delivery_unknown:
    "Signalから送信の確認が得られませんでした。もう一度送信する前にメッセージを確認してください。",
  whatsapp_delivery_unknown:
    "WhatsAppから送信の確認が得られませんでした。もう一度送信する前にメッセージを確認してください。",
});

locale("ja", toolOutcomeActionText, {
  microsoft_not_allowed: "設定を変更",
  microsoft_not_granted: "接続を表示",
  microsoft_sign_in_required: "もう一度サインイン",
});
