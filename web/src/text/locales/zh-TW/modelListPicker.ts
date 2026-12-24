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
  emptyReason: {
    paused: "管理員已暫停可用的AI服務。請聯絡管理員開放其中一項。",
    unknown: "無法檢查AI服務的使用限制。請重試或聯絡管理員。",
    not_set_up: "沒有設定適合這項用途的AI服務。請聯絡管理員檢查服務設定。",
  },
  allOptions: "在AI設定中查看所有選項",
  claudeUnconfirmed: "尚未確認登入。請到「設定 › AI」重新登入。",
});
