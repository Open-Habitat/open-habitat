import { locale } from "../../../i18n";
import { agentMessageText } from "../../agentMessage";

export default locale("zh-TW", agentMessageText, {
  from: (name) => `來自「${name}」的訊息`,
  to: (name) => `傳給「${name}」的訊息`,
  sentAction: "傳送了訊息",
  status: {
    sent: "已傳送",
    queued: "已加入佇列",
    held: "已暫存待送達",
    withdrawn: "已撤回",
  },
  quote: (who, time) =>
    who && time
      ? `引用：${who}，${time}。前往該訊息。`
      : who
        ? `引用：${who}。前往該訊息。`
        : "引用。前往該訊息。",
  thisAgent: "這個代理",
  ownersOther: "擁有者的另一個對話",
  outside: "不在你對話中的代理",
});
