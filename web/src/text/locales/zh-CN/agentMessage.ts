import { locale } from "../../../i18n";
import { agentMessageText } from "../../agentMessage";

export default locale("zh-CN", agentMessageText, {
  from: (name) => `来自“${name}”的消息`,
  to: (name) => `发给“${name}”的消息`,
  sentAction: "发送了一条消息",
  status: {
    sent: "已发送",
    queued: "已加入队列",
    held: "已暂存待送达",
    withdrawn: "已撤回",
  },
  quote: (who, time) =>
    who && time
      ? `引用：${who}，${time}。前往该消息。`
      : who
        ? `引用：${who}。前往该消息。`
        : "引用。前往该消息。",
  thisAgent: "此智能体",
  ownersOther: "所有者的另一个对话",
  outside: "你的对话之外的智能体",
});
