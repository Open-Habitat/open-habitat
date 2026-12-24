import { locale } from "../../../i18n";
import { aiOfferListText } from "../../aiOfferList";

export default locale("ja", aiOfferListText, {
  chatgpt: "ChatGPTサブスクリプション",
  chatgptHow:
    "OpenAIのアカウントでサインインします。利用はサブスクリプションに含まれます。",
  claude: "Claudeサブスクリプション",
  claudeHow:
    "Claudeのアカウントでサインインします。利用はサブスクリプションに含まれます。",
  apiKey: (provider) => `${provider}のAPIキー`,
  bills: (provider) => `使った分の料金が${provider}から請求されます。`,
  suggests: (name) =>
    `このサイトのおすすめ：${name}。ほかのアカウントは、あとで「設定 › AI」から追加できます。`,
  chooseOne:
    "方法を1つ選んでください。ほかのアカウントは、あとで「設定 › AI」から追加できます。",
  suggestion: "おすすめ",
  subscription: "サブスクリプション",
  keys: "APIキー · 従量課金",
  others: "ほかのAIサービスを使う",
});
