import { locale } from "../../../i18n";
import { skillInvocationText } from "../../skillInvocation";

export default locale("zh-CN", skillInvocationText, {
  show: "显示技能说明",
  instructionsOf: (name) => `技能说明：${name}`,
  eyebrow: "技能说明",
  back: "← 返回对话",
  close: "关闭",
  recorded: "这是调用技能时记录的说明，不是当前的技能文件。",
});
