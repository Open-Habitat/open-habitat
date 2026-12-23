import { locale } from "../../../i18n";
import { liveWorkText } from "../../liveWork";

export default locale("zh-TW", liveWorkText, {
  thinking: "思考中…",
  thought: (sentence) => `思考中 · ${sentence}`,
  command: (command) => `$ ${command}`,
  silence: (duration) => `已${duration}沒有輸出`,
});
