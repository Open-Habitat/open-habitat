import { locale } from "../../../i18n";
import { spinoffConversationText } from "../../spinoffConversation";

export default locale("zh-TW", spinoffConversationText, {
  prSignedOut:
    "gh尚未登入GitHub，因此沒有pull request的詳細資料。變更仍會顯示。",
  prUnavailable: "無法從gh讀取pull request的詳細資料。變更仍會顯示。",
});
