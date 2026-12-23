import { locale } from "../../../i18n";
import { modelListPickerText } from "../../modelListPicker";

export default locale("zh-TW", modelListPickerText, {
  groups: {
    subscription: "訂閱",
    key: "API金鑰",
  },
  short: {
    "openai-codex": "ChatGPT",
    "claude-bridge": "Claude",
    "google-ai-ultra": "Google AI Ultra",
    openai: "OpenAI",
    anthropic: "Anthropic",
    deepseek: "DeepSeek",
    google: "Google Gemini",
  },
  addMore: "新增訂閱或金鑰",
  emptyTitle: "代理還沒有可用的模型。",
  emptyText: "在AI設定中連線訂閱或API金鑰，相應的模型就會顯示在這裡。",
  allOptions: "在AI設定中檢視全部選項",
  claudeUnconfirmed: "登入尚未得到確認。請在AI設定中重新登入。",
});
