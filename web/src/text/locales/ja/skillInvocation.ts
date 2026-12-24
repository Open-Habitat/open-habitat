import { locale } from "../../../i18n";
import { skillInvocationText } from "../../skillInvocation";

export default locale("ja", skillInvocationText, {
  show: "スキルの指示を表示",
  instructionsOf: (name) => `スキルの指示：${name}`,
  eyebrow: "スキルの指示",
  back: "← 会話に戻る",
  close: "閉じる",
  recorded:
    "スキルが呼び出された時点で記録された指示です。現在のスキルファイルの内容ではありません。",
});
