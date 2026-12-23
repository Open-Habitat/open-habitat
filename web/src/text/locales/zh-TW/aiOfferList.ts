import { locale } from "../../../i18n";
import { aiOfferListText } from "../../aiOfferList";

export default locale("zh-TW", aiOfferListText, {
  chatgpt: "ChatGPT訂閱",
  chatgptHow: "使用你的OpenAI帳號登入，用量包含在訂閱中。",
  claude: "Claude訂閱",
  claudeHow: "使用你的Claude帳號登入，用量包含在訂閱中。",
  apiKey: (provider) => `${provider} API金鑰`,
  bills: (provider) => `由${provider}依用量收費。`,
  suggests: (name) =>
    `此網站建議使用${name}。之後可以在「設定 › AI」新增其他帳號。`,
  chooseOne: "請選擇一種方式。之後可以在「設定 › AI」新增其他帳號。",
  suggestion: "建議",
  subscription: "訂閱",
  keys: "API金鑰 · 依用量計費",
  others: "使用其他AI服務",
});
