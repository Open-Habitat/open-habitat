import { locale } from "../../../i18n";
import { heldMessagesText } from "../../heldMessages";

export default locale("ja", heldMessagesText, {
  notSent: "メッセージは送信していません。テキストはメッセージ欄に戻しました。",
  rejected:
    "エージェントがメッセージを拒否しました。テキストはメッセージ欄に戻しました。",
  undelivered:
    "受け渡しが途中で切れたため、エージェントはメッセージを受け取っていません。テキストと添付ファイルはメッセージ欄に戻しました。大きな添付ファイルは受け渡しに時間がかかりすぎることがあります。その場合は、一度に送る数を減らしてください。",
  notDelivered: "メッセージは送信されませんでした。メッセージ欄に戻しました。",
  manyNotDelivered:
    "メッセージは送信されませんでした。すべてメッセージ欄に戻しました。",
  alreadyTaken: "エージェントはすでにメッセージを受け取っていました。",
  stopNotDone: "待機中のメッセージを停止できませんでした。",
  stopUncertain:
    "停止できたかどうか確認できません。サーバーが確認するまで、メッセージは保留のままです。",
  restartFailed:
    "エージェントを再起動できませんでした。メッセージは残っています。",
});
