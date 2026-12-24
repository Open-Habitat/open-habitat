import { locale } from "../../../i18n";
import { nextWaitingRowText } from "../../nextWaitingRow";

export default locale("ja", nextWaitingRowText, {
  meanwhile: "その間に",
  waiting: (n) => `${n}件が返答待ち`,
  go: "次を開く",
});
