import { locale } from "../../../i18n";
import { conversationJournalText } from "../../conversationJournal";

export default locale("zh-TW", conversationJournalText, {
  unreachable: "無法連線到事件串流。請檢查網路連線或重試。",
  forbidden: "伺服器不允許使用事件串流。",
  serverDown: "無法使用伺服器的事件串流。請重試。",
  recoveryFailed: "無法檢查伺服器的狀態。請重試。",
});
