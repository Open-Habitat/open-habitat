import { locale } from "../../../i18n";
import { modelsText } from "../../models";

export default locale("zh-TW", modelsText, {
  routes: {
    "openai-codex": "ChatGPT訂閱",
    "claude-bridge": "Claude訂閱",
    "google-ai-ultra": "Google AI Ultra方案",
    openai: "OpenAI API",
    anthropic: "Anthropic API",
    deepseek: "DeepSeek API",
    google: "Google Gemini API",
  },
  notChosen: "未選擇",
  loading: "正在載入…",
  automatic: "自動",
  fieldLabel: (label, auto, name, route, thinking) =>
    `${label}：${auto ? "自動，" : ""}${name}${route ? `，${route}` : ""}${thinking ? `，推理強度${thinking}` : ""}`,
  close: "關閉",
  summary: (model, thinking) => `${model} · 推理強度${thinking}`,
  modelUnknown: "模型未知",
  unknown: "未知",
  unavailable: "不可用",
  refusedTitle: "模型供應商拒絕以此憑證使用該模型。請選擇其他模型。",
  currentBroken: "目前模型無法在你的帳號上使用。開始新對話前，請選擇其他模型。",
  oldRefusal: "模型被拒絕超過一週後，可以再次選擇。你的訂閱可能已有變化。",
  older: (n) => `舊版模型（${n}）`,
  thinking: "推理強度",
  supportedLevel: (level) => `模型支援的強度：${level}`,
  catalogUnavailable:
    "無法讀取代理的模型列表。目前只顯示對話中出現過的模型。請在「設定」中檢查登入狀態。",
  ai: "AI",
  provider: "模型供應商",
  claudeUnavailable: "Claude訂閱不可用：登入尚未得到確認。",
  aiSettings: "AI設定",
  currentDefault: (route) => `代理目前的預設設定：${route}。它不會自動變更。`,
  notForBackground: "不能用於背景工作",
  now: (name) => `目前為${name}`,
  conversationOwn: "對話自己的模型",
  alsoDefault: "同時設為新對話的預設模型",
  chatOnlyDefault: (settings) => (
    <>
      你可以在此對話中使用該模型。如果還想將其設為預設模型，請先在{settings}
      中檢視影響。
    </>
  ),
  notChanged: "此對話的模型不會變更。已傳送的訊息不會重複傳送。草稿會保留。",
  changeDefault: "變更預設模型",
  choose: "選擇",
  startWith: (model) => `使用${model}開始新對話`,
  savedToPi:
    "儲存為Pi自身的預設設定（~/.pi/agent/settings.json），因此通過SSH使用時也是同一模型。已開啟的對話不會變更。",
  noModels: "無法讀取代理的模型列表。請檢查登入狀態。",
  loadingModels: "正在載入代理的模型…",
  saving: "正在儲存選擇…",
  confirming: "代理正在確認選擇…",
  confirmed: "選擇已確認。",
  defaultRefused: (reason) => `預設模型未變更：${reason}已恢復之前的選擇。`,
  saveUncertain: "無法確認模型是否已儲存。請重試。",
  session: "登入工作階段不允許儲存。請重新登入。",
  busy: "代理的設定正被占用。請稍後重試。",
  notSaved: "代理未將該選擇儲存為預設設定。",
  defaultModel: "預設模型",
  forNew: "用於新對話",
  defaultBroken: (name, route, signIn) =>
    `${name}（${route}）上次沒有回應。請選擇其他預設模型，或在下方修復${signIn ? "登入" : "金鑰"}。`,
  thinkingLevelHidden: "· 推理強度",
  families: {
    fable: "能力最強，適合最困難的工作；速度最慢，費用最高。",
    opus: "擅長要求較高的工作；費用較高。",
    sonnet: "適合日常使用的通用模型；比Opus更快、更便宜。",
    haiku: "速度最快，費用最低，適合簡短、簡單的任務。",
    astra: "能力最強，適合最困難的工作；速度最慢，費用最高。",
    sol: "適合日常使用的通用模型；比Astra更快、更便宜。",
    terra: "比Sol更輕量，適合更看重速度的情形。",
    luna: "速度最快，費用最低，適合簡短、簡單的任務。",
  },
  thinkingAbout:
    "模型在回答前進行多少思考。較高的強度有助於完成困難的工作，但速度更慢，費用更高。",
  thinkingShort: "強度越高，回答越周全，但速度更慢，費用更高。",
});
