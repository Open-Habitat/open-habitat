import { locale } from "../../../i18n";
import { bashToolCardText } from "../../bashToolCard";

export default locale("zh-TW", bashToolCardText, {
  lines: (n) => `${n}行`,
  firstLineOnly: "只顯示第一行",
  showAll: "顯示完整指令",
  copied: "已複製指令",
  copy: "複製指令",
});
