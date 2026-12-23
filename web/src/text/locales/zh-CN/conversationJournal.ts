import { locale } from "../../../i18n";
import { conversationJournalText } from "../../conversationJournal";

export default locale("zh-CN", conversationJournalText, {
  unreachable: "无法连接到事件流。请检查网络连接或重试。",
  forbidden: "服务器不允许连接事件流。",
  serverDown: "服务器的事件流不可用。请重试。",
  recoveryFailed: "未能检查服务器的状态。请重试。",
});
