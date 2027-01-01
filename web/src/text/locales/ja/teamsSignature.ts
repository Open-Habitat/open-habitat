import { locale } from "../../../i18n";
import { teamsSignatureText } from "../../teamsSignature";

export default locale("ja", teamsSignatureText, {
  on: "オン",
  off: "オフ",
  loading: "Teamsの設定を読み込んでいます…",
  empty: "エージェントがTeamsメッセージを送信できるアカウントがありません。",
  loadFailed: "Teamsの設定を読み込めませんでした。",
  saveFailed:
    "変更を確認できませんでした。もう一度試すか、このページを開き直して設定を確認してください。",
});
