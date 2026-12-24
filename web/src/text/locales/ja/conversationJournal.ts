import { locale } from "../../../i18n";
import { conversationJournalText } from "../../conversationJournal";

export default locale("ja", conversationJournalText, {
  unreachable:
    "イベントの受信に接続できませんでした。ネットワーク接続を確認するか、もう一度お試しください。",
  forbidden: "サーバーがイベントの受信を許可しませんでした。",
  serverDown:
    "サーバーからのイベントの受信を利用できません。もう一度お試しください。",
  recoveryFailed:
    "サーバーの状態を確認できませんでした。もう一度お試しください。",
});
