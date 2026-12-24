import { locale } from "../../../i18n";
import { newConversationAskText } from "../../newConversationAsk";

export default locale("ja", newConversationAskText, {
  refused: (reason) => `依頼は送信していません：${reason}`,
  uncertain:
    "依頼を送信できたか確認できません。会話の一覧を確認してください。依頼は自動では再送信されません。",
  sending: "依頼を送信しています…",
});
