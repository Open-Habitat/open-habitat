import { locale } from "../../../i18n";
import { agentMessageText } from "../../agentMessage";

export default locale("ja", agentMessageText, {
  from: (name) => `「${name}」からのメッセージ`,
  to: (name) => `「${name}」へのメッセージ`,
  sentAction: "メッセージを送信",
  status: {
    sent: "送信済み",
    queued: "キューに追加",
    held: "配信待ちとして保留",
    withdrawn: "取り消し済み",
  },
  quote: (who, time) =>
    who && time
      ? `引用：${who}（${time}）。メッセージへ移動します。`
      : who
        ? `引用：${who}。メッセージへ移動します。`
        : "引用。メッセージへ移動します。",
  thisAgent: "このエージェント",
  ownersOther: "所有者の別の会話",
  outside: "自分の会話の外にいるエージェント",
});
