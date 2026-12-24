import { locale } from "../../../i18n";
import { permissionQuestionText } from "../../permissionQuestion";

export default locale("ja", permissionQuestionText, {
  asks: "エージェントが許可を求めています",
  onAccount: (provider, address) => `${provider}アカウント：${address}`,
  allow: "許可",
  deny: "許可しない",
  stop: "エージェントを停止",
  technical: "呼び出しの詳細",
  waiting: "エージェントが許可を待っています",
  headerWaiting: "許可待ち",
  allowed: "許可しました",
  denied: "許可しませんでした",
  unavailable: "この画面からは回答できません。",
});
