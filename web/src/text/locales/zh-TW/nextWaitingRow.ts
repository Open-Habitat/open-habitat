import { locale } from "../../../i18n";
import { nextWaitingRowText } from "../../nextWaitingRow";

export default locale("zh-TW", nextWaitingRowText, {
  meanwhile: "在此期間",
  waiting: (n) => `${n}個對話等待你回應`,
  go: "開啟下一個",
});
