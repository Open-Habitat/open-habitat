import { locale } from "../../../i18n";
import { modelListPickerText } from "../../modelListPicker";

export default locale("ja", modelListPickerText, {
  groups: {
    subscription: "サブスクリプション",
    key: "APIキー",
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
  addMore: "サブスクリプションまたはキーを追加",
  emptyTitle: "エージェントが使えるモデルはまだありません。",
  emptyText:
    "「設定 › AI」でサブスクリプションまたはAPIキーを接続すると、そのモデルがここに表示されます。",
  allOptions: "AI設定ですべての選択肢を見る",
  claudeUnconfirmed:
    "サインインを確認できていません。「設定 › AI」でもう一度サインインしてください。",
});
