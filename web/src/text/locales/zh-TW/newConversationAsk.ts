import { locale } from "../../../i18n";
import { newConversationAskText } from "../../newConversationAsk";

export default locale("zh-TW", newConversationAskText, {
  refused: (reason) => `要求未傳送：${reason}`,
  uncertain: "無法確認要求的結果。請查看對話清單；系統不會自動重新傳送要求。",
  sending: "正在傳送要求。",
});
