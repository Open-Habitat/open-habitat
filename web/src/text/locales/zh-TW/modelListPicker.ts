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
  emptyTitle: "代理還沒有模型可用。",
  emptyText: "在「設定 › AI」中連接訂閱或API金鑰，可用的模型就會出現在這裡。",
  allOptions: "在AI設定中查看所有選項",
  claudeUnconfirmed: "尚未確認登入。請到「設定 › AI」重新登入。",
});
