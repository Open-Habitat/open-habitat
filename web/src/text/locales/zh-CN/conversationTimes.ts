import { locale } from "../../../i18n";
import { conversationTimesText } from "../../conversationTimes";

export default locale("zh-CN", conversationTimesText, {
  today: "今天",
  yesterday: "昨天",
  minutes: (n) => `${n}分钟`,
  hours: (h, m) => (m ? `${h}小时${m}分钟` : `${h}小时`),
  turnTook: (took) => `本轮用时${took}`,
  // Intl's short month gives "11月20日周五"; the numeric one gives "11/20周五".
  numericMonth: () => false,
});
