import { locale } from "../../../i18n";
import { conversationActionsText } from "../../conversationActions";

export default locale("zh-CN", conversationActionsText, {
  dismissNotice: "关闭通知",
  readOnlyRefusal:
    "消息未发送，因为此对话目前为只读。文字已放回输入框：请继续此对话，或新建对话。",
  sendRefusal:
    "消息未发送，因为对话状态发生了变化，例如智能体已经开始工作。文字已放回输入框：请重新发送。如果智能体正在工作，消息会作为引导发送给它，或进入队列。",
  queueRefusal:
    "消息未发送，因为智能体的本轮工作已经结束，或对话状态发生了变化。文字已放回输入框：请重新发送。",
  creating: "正在创建 · 等待结果",
  closeEmptyFailed: "未能关闭上一个空对话。请从列表中单独关闭它。",
  createRefused: (reason) => `未创建新对话：${reason}`,
  createUncertain:
    "无法确定对话是否已创建。请先刷新，再决定是否重试；请求不会自动重新发送。",
  createUnconfirmed: "无法确认你的登录会话。未创建任何内容。",
  awaitingAck: "消息正在等待确认",
  awaitingNative: "消息正在等待智能体接受",
  sendError: "发送失败。正在自动检查原消息是否已得到确认。",
  queueRestored: "从队列中移除的消息已放回输入框。",
  queueEmpty: "队列原本就是空的。",
  clearUncertain:
    "无法确定队列是否已清空。请检查状态；由于没有收到确认，消息未放回输入框。",
  sessionUnconfirmed: "无法确认你的登录会话。",
});
