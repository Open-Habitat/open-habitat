import { locale } from "../../../i18n";
import { antigravityText } from "../../antigravityConversation";

export default locale("ja", antigravityText, {
  title: "Antigravity",
  signInSettings: "Antigravityのサインイン設定を開く",
  runtime: "エージェント",
  start: "Antigravityで開始",
  opening: "Antigravityの会話を開いています…",
  list: "Antigravityの会話",
  back: "ワークスペースに戻る",
  openAgain: "履歴を再読み込み",
  working: "Antigravityが作業中です",
  waiting: "Antigravityが許可を待っています",
  cancelling: "停止しています…",
  idle: "メッセージを待っています",
  allowOnce: "今回だけ許可",
  approval: "許可はこの要求にだけ適用されます。",
  approvalUnavailable: "この要求は、この画面では承認できません。",
  model: "モデル",
  thinking: "思考レベル",
  tool: "ツール",
  toolPending: "待機中",
  toolWorking: "実行中",
  toolDone: "完了",
  toolFailed: "失敗",
  historyLimited: "ここに表示しているのはAntigravityの履歴の一部です。",
  offline:
    "接続が切れました。次のメッセージを送信する前に、履歴を再読み込みしてください。",
  sendUnknown:
    "Antigravityがメッセージを受け取ったか確認できません。もう一度送信する前に、履歴を確認してください。",
  createUnknown:
    "会話が開いたか確認できません。新しく開始する前に、ワークスペースのAntigravityの会話を確認してください。",
  errors: {
    acp_missing:
      "サーバーにAntigravityがありません。Googleのagyをインストールし、デーモンのOPEN_HABITAT_AGYにその絶対パスを設定してから、デーモンを再起動してください。",
    acp_signed_out: "Antigravityにサインインしていません。",
    acp_session_missing:
      "Antigravityでこの会話が見つかりません。代わりの新しい会話は作成していません。",
    capability_off:
      "サーバーのルールにより、Antigravityは一時停止されています。進行中のターンは最後まで続きますが、新しいターンは開始できません。会話は残ります。",
    acp_unavailable: "Antigravityから想定どおりの応答がありませんでした。",
    acp_incompatible:
      "このバージョンのAntigravityは、Habitatに必要な会話履歴を提供していません。",
    acp_workspace: "会話のワークスペースを開けません。",
    acp_interrupted:
      "Antigravityとの接続が切れたか、ターンがタイムアウトしました。メッセージは再送信していません。",
    acp_cancelled: "ターンを停止しました。",
    acp_turn_limited:
      "Antigravityは、通常の終わりに達する前にターンを終了しました。",
    acp_stale_view:
      "この画面の情報は古くなっています。続ける前に、履歴を再読み込みしてください。",
    acp_stale_permission:
      "この許可の要求はすでに無効か、その回答を選べません。",
    acp_busy:
      "Antigravityは現在この操作を受け付けられません。ターンの終了を待つか、別のエージェントを閉じて枠を空けてください。",
    acp_attachments:
      "Antigravityに添付できるのは、対応している画像とテキストファイルだけです（合計4 MBまで、テキストファイルは1個128 KBまで）。",
    invalid_request:
      "通常のメッセージを送信してください（8 KBまで）。Antigravityの会話ではコマンドを使えません。",
    resource_not_found:
      "Antigravityの会話を利用できません。実験的機能「Antigravityの会話」の設定を確認してください。",
  },
});
