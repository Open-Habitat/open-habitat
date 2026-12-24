import { locale } from "../../../i18n";
import { modelsText } from "../../models";

export default locale("ja", modelsText, {
  routes: {
    "openai-codex": "ChatGPTサブスクリプション",
    "claude-bridge": "Claudeサブスクリプション",
    "google-ai-ultra": "Google AI Ultraプラン",
    openai: "OpenAI API",
    anthropic: "Anthropic API",
    deepseek: "DeepSeek API",
    google: "Google Gemini API",
  },
  notChosen: "未選択",
  loading: "読み込んでいます…",
  automatic: "自動",
  fieldLabel: (label, auto, name, route, thinking) =>
    `${label}：${auto ? "自動、" : ""}${name}${route ? `、${route}` : ""}${thinking ? `、思考レベル ${thinking}` : ""}`,
  close: "閉じる",
  summary: (model, thinking) => `${model} · 思考レベル ${thinking}`,
  modelUnknown: "モデル不明",
  unknown: "不明",
  unavailable: "利用できません",
  refusedTitle:
    "この認証情報では、プロバイダーがこのモデルの使用を拒否しました。別のモデルを選んでください。",
  currentBroken:
    "現在のモデルはこのアカウントでは使えません。新しい会話を始める前に、別のモデルを選んでください。",
  oldRefusal:
    "拒否されてから1週間を過ぎたモデルは、もう一度選べます。サブスクリプションが変わった可能性があるためです。",
  older: (n) => `以前のモデル（${n}）`,
  thinking: "思考レベル",
  supportedLevel: (level) => `モデルが対応するレベル：${level}`,
  catalogUnavailable:
    "エージェントのモデル一覧を読み取れませんでした。会話で使われたことのあるモデルだけを表示しています。設定でサインインの状態を確認してください。",
  ai: "AI",
  provider: "プロバイダー",
  claudeUnavailable:
    "Claudeサブスクリプションは利用できません。サインインを確認できていません。",
  aiSettings: "AI設定",
  savedDefault: (route) => `保存した既定のモデル：${route}。`,
  currentDefault: (route) =>
    `エージェントの現在の既定：${route}。自動では変更されません。`,
  notForBackground: "バックグラウンド処理には使えません",
  now: (name) => `現在：${name}`,
  conversationOwn: "この会話のモデル",
  alsoDefault: "新しい会話の既定にも設定",
  chatOnlyDefault: (settings) => (
    <>
      このモデルはこの会話で使えます。既定にもする場合は、{settings}
      で影響を確認してください。
    </>
  ),
  notChanged:
    "この会話のモデルは変わりません。送信済みのメッセージが再送信されることはありません。下書きは残ります。",
  changeDefault: "既定のモデルを変更",
  choose: "選択",
  startWith: (model) => `${model}で新しい会話を開始`,
  savedToPi:
    "Pi自体の既定（~/.pi/agent/settings.json）に保存されるため、SSHでも同じモデルが使われます。開いている会話のモデルは変わりません。",
  noModels:
    "エージェントのモデル一覧を読み取れませんでした。サインインの状態を確認してください。",
  loadingModels: "エージェントのモデルを読み込んでいます…",
  saving: "選択を保存しています…",
  confirming: "エージェントが選択を確認しています…",
  confirmed: "選択を確認しました。",
  defaultRefused: (reason) =>
    `既定は変更されていません：${reason}以前の選択に戻しました。`,
  saveUncertain:
    "モデルを保存できたか確認できませんでした。もう一度お試しください。",
  session:
    "現在のサインインでは保存できませんでした。もう一度サインインしてください。",
  busy: "エージェントの設定が使用中でした。少し待ってからもう一度お試しください。",
  notSaved: "エージェントは選択を既定として保存しませんでした。",
  defaultModel: "既定のモデル",
  forNew: "新しい会話用",
  defaultPaused: (name, standIn) =>
    `サイトのルールにより、既定のモデル${name}は一時停止中です。${standIn ? "解除されるまで、新しい会話は上のモデルで始まります。解除されると、元の既定に戻ります。" : "接続済みのモデルで、ほかに許可されているものはありません。許可されているサービスを接続するか、管理者に問い合わせてください。"}`,
  defaultBroken: (name, route, signIn) =>
    `${name}（${route}）は前回応答しませんでした。別の既定を選ぶか、下で${signIn ? "サインイン" : "キー"}の問題を解決してください。`,
  thinkingLevelHidden: "· 思考レベル",
  families: {
    fable:
      "最も難しい作業に向く、最も高性能なモデルです。最も遅く、コストも最も高くなります。",
    opus: "難しい作業が得意です。コストはやや高めです。",
    sonnet: "普段使いの万能モデルです。Opusより速く、コストも低めです。",
    haiku:
      "最も速く、コストも最も低いモデルです。短く簡単な作業に向いています。",
    astra:
      "最も難しい作業に向く、最も高性能なモデルです。最も遅く、コストも最も高くなります。",
    sol: "普段使いの万能モデルです。Astraより速く、コストも低めです。",
    terra: "Solより軽いモデルです。速さを優先したいときに向いています。",
    luna: "最も速く、コストも最も低いモデルです。短く簡単な作業に向いています。",
  },
  thinkingAbout:
    "モデルが返信の前にどれだけ考えるかを決めます。高いレベルは難しい作業に役立ちますが、時間とコストが増えます。",
  thinkingShort: "高いほど丁寧に考えますが、時間とコストが増えます。",
});
