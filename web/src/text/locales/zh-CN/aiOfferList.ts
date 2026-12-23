import { locale } from "../../../i18n";
import { aiOfferListText } from "../../aiOfferList";

export default locale("zh-CN", aiOfferListText, {
  chatgpt: "ChatGPT订阅",
  chatgptHow: "使用你的OpenAI账号登录。使用量包含在你的订阅中。",
  claude: "Claude订阅",
  claudeHow: "使用你的Claude账号登录。使用量包含在你的订阅中。",
  apiKey: (provider) => `${provider} API密钥`,
  bills: (provider) => `由${provider}按使用量计费。`,
  suggests: (name) =>
    `本站点建议使用：${name}。之后可在“设置 › AI”中添加其他账号。`,
  chooseOne: "请选择一种方式。之后可在“设置 › AI”中添加其他账号。",
  suggestion: "建议",
  subscription: "订阅",
  keys: "API密钥 · 按使用量付费",
  others: "使用其他AI服务",
});
