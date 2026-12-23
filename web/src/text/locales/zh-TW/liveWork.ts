import { locale } from "../../../i18n";
import { liveWorkText } from "../../liveWork";

export default locale("zh-TW", liveWorkText, {
  thinking: "正在思考…",
  thought: (sentence) => `正在思考 · ${sentence}`,
  command: (command) => `$ ${command}`,
  silence: (duration) => `已有${duration}沒有輸出`,
});
