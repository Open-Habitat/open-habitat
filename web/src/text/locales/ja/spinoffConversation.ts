import { locale } from "../../../i18n";
import { spinoffConversationText } from "../../spinoffConversation";

export default locale("ja", spinoffConversationText, {
  prSignedOut:
    "ghがGitHubにサインインしていないため、プルリクエストの詳細がありません。変更は表示しています。",
  prUnavailable:
    "ghからプルリクエストの詳細を読み取れませんでした。変更は表示しています。",
});
