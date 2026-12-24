import { locale } from "../../../i18n";
import { factsText } from "../../facts";

export default locale("ja", factsText, {
  separator: " · ",
  listComma: "、",
  clauseComma: "、",
  quoted: (text) => `「${text}」`,
  fullStop: "。",
  colon: "：",
  seconds: (seconds) => `${seconds}秒`,
  minutes: (minutes) => `${minutes}分`,
  minutesSeconds: (minutes, seconds) => `${minutes}分${seconds}秒`,
  hoursMinutes: (hours, minutes) => `${hours}時間${minutes}分`,
});
