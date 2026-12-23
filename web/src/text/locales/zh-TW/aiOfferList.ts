import { locale } from "../../../i18n";
import { aiOfferListText } from "../../aiOfferList";

export default locale("zh-TW", aiOfferListText, {
  chatgpt: "ChatGPT訂閱",
  chatgptHow: "使用你的OpenAI帳號登入。使用量包含在你的訂閱中。",
  claude: "Claude訂閱",
  claudeHow: "使用你的Claude帳號登入。使用量包含在你的訂閱中。",
  apiKey: (provider) => `${provider} API金鑰`,
  bills: (provider) => `由${provider}按使用量計費。`,
  suggests: (name) =>
    `本網站建議使用：${name}。之後可在「設定 › AI」中新增其他帳號。`,
  chooseOne: "請選擇一種方式。之後可在「設定 › AI」中新增其他帳號。",
  suggestion: "建議",
  subscription: "訂閱",
  keys: "API金鑰 · 按使用量付費",
  others: "使用其他AI服務",
});
