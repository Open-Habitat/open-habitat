import { locale } from "../../../i18n";
import { factsText } from "../../facts";

export default locale("zh-TW", factsText, {
  separator: "\u00a0·\u00a0",
  listComma: "、",
  clauseComma: "，",
  quoted: (text) => `「${text}」`,
  fullStop: "。",
  colon: "：",
  seconds: (seconds) => `${seconds}秒`,
  minutes: (minutes) => `${minutes}分鐘`,
  minutesSeconds: (minutes, seconds) => `${minutes}分${seconds}秒`,
  hoursMinutes: (hours, minutes) => `${hours}小時${minutes}分鐘`,
});
