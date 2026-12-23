import { locale } from "../../../i18n";
import { conversationJournalText } from "../../conversationJournal";

export default locale("zh-TW", conversationJournalText, {
  unreachable: "無法連線到事件流。請檢查網路連線或重試。",
  forbidden: "伺服器不允許連線事件流。",
  serverDown: "伺服器的事件流不可用。請重試。",
  recoveryFailed: "未能檢查伺服器的狀態。請重試。",
});
