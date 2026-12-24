import { locale } from "../../../i18n";
import { factsText } from "../../facts";

export default locale("zh-CN", factsText, {
  separator: "\u00a0·\u00a0",
  listComma: "、",
  clauseComma: "，",
  quoted: (text) => `“${text}”`,
  fullStop: "。",
  colon: "：",
  seconds: (seconds) => `${seconds}秒`,
  minutes: (minutes) => `${minutes}分钟`,
  minutesSeconds: (minutes, seconds) => `${minutes}分${seconds}秒`,
  hoursMinutes: (hours, minutes) => `${hours}小时${minutes}分钟`,
});
