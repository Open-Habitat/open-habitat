import { locale } from "../../../i18n";
import { conversationActionsText } from "../../conversationActions";

export default locale("ja", conversationActionsText, {
  dismissNotice: "お知らせを閉じる",
  readOnlyRefusal:
    "この会話は現在読み取り専用のため、メッセージは送信していません。テキストはメッセージ欄に戻しました。会話を続けるか、新しい会話を開始してください。",
  sendRefusal:
    "エージェントが先に作業を始めたなど、会話の状態が変わったため、メッセージは送信していません。テキストはメッセージ欄に戻しました。もう一度送信してください。エージェントが作業中の場合、メッセージは「途中で指示」として届くか、キューに入ります。",
  queueRefusal:
    "エージェントのターンがすでに終了したか、会話の状態が変わったため、メッセージは送信していません。テキストはメッセージ欄に戻しました。もう一度送信してください。",
  creating: "作成中 · 結果を待っています",
  closeEmptyFailed:
    "前の空の会話を閉じられませんでした。一覧から個別に閉じてください。",
  createRefused: (reason) => `新しい会話は作成していません：${reason}`,
  createUncertain:
    "会話を作成できたか確認できません。もう一度試す前に、情報を更新してください。作成の要求は自動では再送信されません。",
  createUnconfirmed:
    "サインインの状態を確認できませんでした。何も作成していません。",
  awaitingAck: "メッセージの受信確認を待っています",
  awaitingNative: "エージェントがメッセージを受け付けるのを待っています",
  sendError:
    "送信中にエラーが発生しました。元のメッセージが受信されたかを自動で確認しています。",
  queueRestored: "キューから取り出したメッセージを、メッセージ欄に戻しました。",
  queueEmpty: "キューはすでに空でした。",
  clearUncertain:
    "キューを空にできたか確認できません。状態を確認してください。受信確認がないため、メッセージは戻していません。",
  sessionUnconfirmed: "サインインの状態を確認できませんでした。",
});
