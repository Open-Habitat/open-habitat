import { locale } from "../../../i18n";
import { conversationTimesText } from "../../conversationTimes";

export default locale("zh-TW", conversationTimesText, {
  today: "今天",
  yesterday: "昨天",
  minutes: (n) => `${n}分鐘`,
  hours: (h, m) => (m ? `${h}小時${m}分鐘` : `${h}小時`),
  turnTook: (took) => `本回合花了${took}`,
  // Intl's short month gives "11月20日 週五"; the numeric one gives "11/20 週五".
  numericMonth: () => false,
});
