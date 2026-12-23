import { locale } from "../../../i18n";
import { spinoffConversationText } from "../../spinoffConversation";

export default locale("zh-TW", spinoffConversationText, {
  prSignedOut:
    "缺少 pull request 的詳細資訊，因為gh尚未登入GitHub。變更內容仍會顯示。",
  prUnavailable: "無法通過gh讀取 pull request 的詳細資訊。變更內容仍會顯示。",
});
