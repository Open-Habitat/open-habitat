import { locale } from "../../../i18n";
import { cloneProgressCopy } from "../../cloneProgress";

export default locale("ja", cloneProgressCopy, {
  receiving: "受信中",
  finishing: "仕上げ中",
  connecting: "接続中",
  percent: (n) => ` ${n}%`,
});
