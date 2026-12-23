import { locale } from "../../../i18n";
import { cloneProgressCopy } from "../../cloneProgress";

export default locale("zh-CN", cloneProgressCopy, {
  receiving: "正在接收",
  finishing: "正在完成",
  connecting: "正在连接",
  percent: (n) => ` ${n}%`,
});
