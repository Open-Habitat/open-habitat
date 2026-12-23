import { formatNumber, locale } from "../../../i18n";
import { openQuestionsText } from "../../openQuestions";

export default locale("zh-CN", openQuestionsText, {
  title: "待回答的问题",
  count: (n) => `${formatNumber(n)}个待回答的问题`,
  blocked: (question) => `Pi正在等待：${question}`,
  show: "显示",
  close: "关闭",
  answer: "回答",
  jump: "前往问题",
  waiting: "Pi正在等待你回答",
  empty: "没有待回答的问题。",
  asked: "智能体的问题",
  replying: "正在回答问题",
});
