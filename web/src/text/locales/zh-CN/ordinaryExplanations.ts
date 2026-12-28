import { locale } from "../../../i18n";
import { ordinaryExplanationsText } from "../../ordinaryExplanations";

export default locale("zh-CN", ordinaryExplanationsText, {
  others: "也说明其他部分",
  close: "关闭",
  closeThis: (name: string) => `关闭说明：${name}`,
  showRest: "显示其余内容",
  said: (name: string, where: string, text: string) =>
    `已打开说明。${name}${where}${text} 按Esc关闭。`,
});
