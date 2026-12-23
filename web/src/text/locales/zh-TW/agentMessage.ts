import { locale } from "../../../i18n";
import { agentMessageText } from "../../agentMessage";

export default locale("zh-TW", agentMessageText, {
  from: (name) => `來自「${name}」的訊息`,
  to: (name) => `發給「${name}」的訊息`,
  sentAction: "傳送了一則訊息",
  status: {
    sent: "已傳送",
    queued: "排隊中",
    held: "等待送達",
  },
  quote: (who, time) =>
    who && time
      ? `引用：${who}，${time}。前往該訊息。`
      : who
        ? `引用：${who}。前往該訊息。`
        : "引用。前往該訊息。",
  thisAgent: "此代理",
  ownersOther: "擁有者的另一個對話",
  outside: "你的對話之外的代理",
});
