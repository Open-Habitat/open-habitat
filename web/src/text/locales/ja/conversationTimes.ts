import { locale } from "../../../i18n";
import { conversationTimesText } from "../../conversationTimes";

export default locale("ja", conversationTimesText, {
  today: "今日",
  yesterday: "昨日",
  minutes: (n) => `${n}分`,
  hours: (h, m) => (m ? `${h}時間${m}分` : `${h}時間`),
  turnTook: (took) => `ターンの所要時間 ${took}`,
  numericMonth: () => false,
});
