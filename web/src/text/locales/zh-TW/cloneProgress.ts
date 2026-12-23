import { locale } from "../../../i18n";
import { cloneProgressCopy } from "../../cloneProgress";

export default locale("zh-TW", cloneProgressCopy, {
  receiving: "正在接收",
  finishing: "即將完成",
  connecting: "正在連線",
  percent: (n) => ` ${n}%`,
});
