import { locale } from "../../../i18n";
import { skillInvocationText } from "../../skillInvocation";

export default locale("zh-TW", skillInvocationText, {
  show: "顯示技能的指示",
  instructionsOf: (name) => `技能指示：${name}`,
  eyebrow: "技能指示",
  back: "← 回到對話",
  close: "關閉",
  recorded: "這是呼叫技能當時記錄的指示，不是目前的技能檔案。",
});
