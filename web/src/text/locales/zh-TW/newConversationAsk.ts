import { locale } from "../../../i18n";
import { newConversationAskText } from "../../newConversationAsk";

export default locale("zh-TW", newConversationAskText, {
  refused: (reason) => `請求未傳送：${reason}`,
  uncertain: "無法確定請求的結果。請檢視對話列表；請求不會自動重新傳送。",
  sending: "正在傳送請求。",
});
