import { locale } from "../../../i18n";
import { skillInvocationText } from "../../skillInvocation";

export default locale("zh-TW", skillInvocationText, {
  show: "顯示技能說明",
  instructionsOf: (name) => `技能說明：${name}`,
  eyebrow: "技能說明",
  back: "← 返回對話",
  close: "關閉",
  recorded: "這是呼叫技能時記錄的說明，不是目前的技能檔案。",
});
