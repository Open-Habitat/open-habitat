import { locale } from "../../../i18n";
import { ordinaryExplanationsText } from "../../ordinaryExplanations";

export default locale("zh-TW", ordinaryExplanationsText, {
  others: "也說明其他部分",
  close: "關閉",
  closeThis: (name: string) => `關閉說明：${name}`,
  showRest: "顯示其餘內容",
  said: (name: string, where: string, text: string) =>
    `已開啟說明。${name}${where}${text} 按Esc關閉。`,
});
