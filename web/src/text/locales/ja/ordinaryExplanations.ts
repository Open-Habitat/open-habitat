import { locale } from "../../../i18n";
import { ordinaryExplanationsText } from "../../ordinaryExplanations";

export default locale("ja", ordinaryExplanationsText, {
  others: "ほかの部分も説明する",
  close: "閉じる",
  closeThis: (name: string) => `説明を閉じる：${name}`,
  showRest: "続きを表示",
  said: (name: string, where: string, text: string) =>
    `説明を開きました。${name}${where}${text} Escで閉じます。`,
});
