import { locale } from "../../../i18n";
import { useConversationText } from "../../useConversation";

export default locale("zh-CN", useConversationText, {
  loadFailed: "无法加载对话。请重试。",
  rejected: "智能体未接受消息。文本已放回输入框：请重新发送。",
  undelivered:
    "智能体没有收到消息：传送过程被中断。文本和附件已放回输入框。较大的附件可能需要过长的传送时间；如果是这种情况，请减少每次发送的数量。",
  pending: "消息正在等待确认。正在重新检查。",
  uncertain:
    "仍无法确认消息是否已发送。只有在确定智能体没有收到时，才会重新发送。",
  movedOn:
    "由于对话在此期间已有新进展，消息没有重新发送。文本已放回输入框：如果仍然适用，请发送。",
  continued: "继续操作已得到确认。上一轮的结果不明确；请检查原生历史记录。",
  controlGone: "已无法从这里控制此对话。无法确认消息是否已发送。",
  disconnected: "连接已断开。当前显示的是最近一次已知的状态。",
});
