import { locale } from "../../../i18n";
import { nextWaitingRowText } from "../../nextWaitingRow";

export default locale("zh-CN", nextWaitingRowText, {
  meanwhile: "与此同时",
  waiting: (n) => `${n}个对话等待你回应`,
  go: "打开下一个",
});
