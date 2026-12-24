import { locale } from "../../../i18n";
import { taskfleetOwnerTrialText } from "../../taskfleetOwnerTrial";

export default locale("ja", taskfleetOwnerTrialText, {
  available: "利用できます",
  unavailable: "まだ利用できません",
  signIn: "AI設定でChatGPTにサインイン",
  start: "自分だけのPi試用を開始",
  reopen: "同じ会話をもう一度開く",
  status: {
    unavailable: "試用の会話は利用できません。",
    ready: "Piがメッセージを待っています。",
    busy: "Piが作業中です。",
    stopping: "Piを停止しています。",
    ending: "会話を終了しています。",
    ended: "会話は終了しました。",
    invocation_dead: "Piはもう動いていません。ここから会話を再開できません。",
    invocation_uncertain: "Piの状態を確認できませんでした。",
    supervisor_replacement_required:
      "会話の監視プロセスを再起動する必要があります。",
    parked_resume_available: "Piは休眠中です。会話の履歴は引き続き読めます。",
  },
  message: "Piへのメッセージ",
  send: "送信",
  stop: "停止",
  end: "会話を終了",
  resume: "会話を再開",
  reconnect: "Piに再接続",
  allowOnce: "今回だけ許可",
  check: "操作の状態を確認",
  partial: "会話の履歴の一部だけを表示しています。",
  outcome: {
    unknown: "操作の結果を確認できませんでした。再送信しないでください。",
    pending: "Piはまだ操作の受信を確認していません。",
    acknowledged:
      "操作の受信を確認しました。作業はまだ終わっていない可能性があります。",
    written_unconfirmed:
      "回答を送信しました。Piはこの種類の回答の受信を確認しません。",
    refused: "操作は拒否されました。会話の状態を確認してください。",
    settled: "操作は終了しました。",
    not_admitted: "操作は受け付けられませんでした。",
    retired: "操作は送信前に取り消されました。",
    uncertain: "操作がPiに届いたかどうか不明です。再送信しないでください。",
    operator_required: "この操作を終えるには管理者の対応が必要です。",
  },
  settlement: {
    acknowledged: "操作の受信を確認しました。",
    completed: "Piが作業を終えました。",
    failed: "Piは作業を終えられませんでした。",
    interrupted: "作業は中断されました。",
    rejected: "Piが操作を拒否しました。",
    settled: "操作は終了しました。",
    ended: "会話は終了しました。",
    sent_without_ack:
      "回答を送信しました。Piはこの種類の回答の受信を確認しません。",
    withdrawn_before_dispatch: "操作は送信前に取り消されました。",
    same_invocation_verified: "動作中のPiに再接続しました。",
    parking_supervisor_verified: "再接続しました。Piは休眠に入ります。",
    bound_session_verified: "同じ会話を再開しました。",
  },
});
