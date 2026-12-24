import { locale } from "../../../i18n";
import { aiSignInText } from "../../aiSignIn";

const keyCause =
  "キーは無効になっています。取り消されたか、割り当てを使い切った可能性があります。サーバー側では解決できません。";

export default locale("ja", aiSignInText, {
  services: {
    "claude-bridge": {
      title: "Claudeのサインインの有効期限が切れました",
      cause:
        "Claudeがサブスクリプションのサインインを受け付けなくなりました。サーバー側では更新できません。",
      short: "もう一度サインインするまで、Claudeの会話には返信がありません。",
      fix: "もう一度サインイン",
      heading: "Claudeにサインイン",
      done: "Claudeサブスクリプションにサインインしました。",
      bell: "Claude利用不可",
    },
    "openai-codex": {
      title: "ChatGPTのサインインの有効期限が切れました",
      cause:
        "OpenAIがChatGPTサブスクリプションのサインインを受け付けなくなりました。サーバー側では更新できません。",
      short: "もう一度サインインするまで、ChatGPTの会話には返信がありません。",
      fix: "もう一度サインイン",
      heading: "ChatGPTにサインイン",
      done: "ChatGPTサブスクリプションにサインインしました。",
      bell: "ChatGPT利用不可",
    },
    "google-ai-ultra": {
      title: "Googleのサインインの有効期限が切れました",
      cause:
        "GoogleがAI Ultraプランのサインインを受け付けなくなりました（Googleは7日後にサインインを終了します）。サーバー側では更新できません。",
      short:
        "もう一度サインインするまで、Geminiプランの会話には返信がありません。",
      fix: "もう一度サインイン",
      heading: "Googleでサインイン",
      done: "Google AI Ultraプランにサインインしました。",
      bell: "Google利用不可",
    },
    openai: {
      title: "OpenAIがAPIキーを拒否しました",
      cause: keyCause,
      short: "キーを変更するまで、OpenAIのキーを使う会話には返信がありません。",
      fix: "キーを変更",
      heading: "OpenAIのAPIキーを変更",
      done: "OpenAIの新しいキーを保存しました。",
      bell: "OpenAIのキー",
    },
    anthropic: {
      title: "AnthropicがAPIキーを拒否しました",
      cause: keyCause,
      short:
        "キーを変更するまで、Anthropicのキーを使う会話には返信がありません。",
      fix: "キーを変更",
      heading: "AnthropicのAPIキーを変更",
      done: "Anthropicの新しいキーを保存しました。",
      bell: "Anthropicのキー",
    },
    deepseek: {
      title: "DeepSeekがAPIキーを拒否しました",
      cause: keyCause,
      short:
        "キーを変更するまで、DeepSeekのキーを使う会話には返信がありません。",
      fix: "キーを変更",
      heading: "DeepSeekのAPIキーを変更",
      done: "DeepSeekの新しいキーを保存しました。",
      bell: "DeepSeekのキー",
    },
    google: {
      title: "GoogleがGemini APIキーを拒否しました",
      cause:
        "Google AI Studioでキーを確認するか、新しいキーを作成してください。",
      short: "キーを変更するまで、Geminiの会話には返信がありません。",
      fix: "キーを変更",
      heading: "Gemini APIキーを変更",
      done: "Geminiの新しいキーを保存しました。",
      bell: "Geminiのキー",
    },
  },
  turn: (title) => `${title}。メッセージは処理されていません。`,
  waiting: "メッセージ欄で待機中 · サインインするとすぐに自動で送信します。",
  waitingEdited:
    "編集済み · サインインするとすぐに、この内容で自動で送信します。",
  waitingKey: "メッセージ欄で待機中 · 新しいキーを保存すると自動で送信します。",
  waitingKeyEdited:
    "編集済み · 新しいキーを保存すると、この内容で自動で送信します。",
  windowList: "サインインすると、次のメッセージをすぐに送信します：",
  windowListKey: "新しいキーを保存すると、次のメッセージをすぐに送信します：",
  windowNone: "メッセージ欄で待機中のメッセージはありません。",
  edited: "編集済み",
  goes: "送信予定",
  untitled: "無題の会話",
  cancel: "キャンセル",
  sent: (done) => `${done}メッセージを送信しました。`,
});
