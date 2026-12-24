import { locale } from "../../../i18n";
import { liveWorkText } from "../../liveWork";

export default locale("ja", liveWorkText, {
  thinking: "考えています…",
  thought: (sentence) => `思考中 · ${sentence}`,
  command: (command) => `$ ${command}`,
  silence: (duration) => `${duration}間出力なし`,
});
