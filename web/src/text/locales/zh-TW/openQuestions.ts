import { formatNumber, locale } from "../../../i18n";
import { openQuestionsText } from "../../openQuestions";

export default locale("zh-TW", openQuestionsText, {
  title: "待回答的問題",
  count: (n) => `${formatNumber(n)}個待回答的問題`,
  blocked: (question) => `Pi正在等待：${question}`,
  show: "顯示",
  close: "關閉",
  answer: "回答",
  jump: "前往問題",
  waiting: "Pi正在等待你的回答",
  empty: "沒有待回答的問題。",
  asked: "代理的問題",
  replying: "正在回答問題",
});
