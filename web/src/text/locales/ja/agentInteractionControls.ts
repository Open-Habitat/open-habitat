import { locale } from "../../../i18n";
import { agentInteractionControlsText } from "../../agentInteractionControls";

export default locale("ja", agentInteractionControlsText, {
  controls: "エージェントの操作",
  noHandler: "エージェントを操作する機能が接続されていません。",
  sendPending: "送信の受信確認を待っています。",
  sendUncertainReason:
    "前のメッセージを送信できたか確認できません。もう一度送信する前に、状態を確認してください。",
  writeFirst: "送信する前にメッセージを入力してください。",
  interruptPending: "停止の受信確認を待っています。",
  interruptUncertainReason:
    "停止できたか確認できません。もう一度試す前に、状態を確認してください。",
  message: "エージェントへのメッセージ",
  send: "送信",
  interrupt: "ターンを停止",
  messagePending:
    "メッセージの受信確認を待っています。もう一度送信しないでください。",
  messageAccepted:
    "メッセージは受け付けられました。内容が実行されたという確認ではありません。",
  rejectedTitle: "メッセージは受け付けられませんでした",
  rejectedDetail:
    "下書きは残っています。原因を解消してから、送信する意思がある場合だけ、もう一度送信してください。",
  uncertainTitle: "メッセージを送信できたか確認できません",
  uncertainDetail:
    "メッセージは受け付けられた可能性があります。状態を確認してください。自動では再送信されません。下書きは残っています。",
  interruptWaiting: "停止の受信確認を待っています。",
  interruptAccepted:
    "停止の要求は受け付けられました。ターンが終了したことはまだ確認できていません。",
  interruptRejected: "停止は受け付けられませんでした",
  interruptUncertainTitle: "停止できたか確認できません",
  interruptUncertainDetail: "もう一度試す前に、状態を確認してください。",
});
