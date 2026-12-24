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
  emptyReason: {
    paused:
      "管理者がAIサービスの利用を一時停止しています。いずれかの利用を許可するよう管理者に相談してください。",
    unknown:
      "AIサービスの利用制限を確認できませんでした。もう一度試すか、管理者に相談してください。",
    not_set_up:
      "この用途に使えるAIサービスが設定されていません。管理者に設定の確認を依頼してください。",
  },
  allOptions: "AI設定ですべての選択肢を見る",
  claudeUnconfirmed:
    "サインインを確認できていません。「設定 › AI」でもう一度サインインしてください。",
});
