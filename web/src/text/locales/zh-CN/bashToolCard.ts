import { locale } from "../../../i18n";
import { bashToolCardText } from "../../bashToolCard";

export default locale("zh-CN", bashToolCardText, {
  lines: (n) => `${n}行`,
  firstLineOnly: "仅显示第一行",
  showAll: "显示完整命令",
  copied: "命令已复制",
  copy: "复制命令",
});
