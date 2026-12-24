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
  modelUnknown: "模型不明",
  unknown: "不明",
  unavailable: "無法使用",
  refusedTitle: "模型供應商拒絕以這組憑證使用這個模型。請選擇其他模型。",
  currentBroken: "你的帳號無法使用目前的模型。開始新對話前，請先選擇其他模型。",
  oldRefusal: "模型遭拒超過一週後，就能再次選擇。你的訂閱可能已有變更。",
  older: (n) => `較舊的模型（${n}）`,
  thinking: "推理強度",
  supportedLevel: (level) => `模型支援的強度：${level}`,
  catalogUnavailable:
    "無法讀取代理的模型清單。目前只顯示對話中出現過的模型。請在「設定」中檢查登入狀態。",
  ai: "AI",
  provider: "模型供應商",
  claudeUnavailable: "無法使用Claude訂閱：尚未確認登入。",
  aiSettings: "AI設定",
  savedDefault: (route) => `已儲存的預設模型：${route}。`,
  currentDefault: (route) => `代理目前的預設：${route}。系統不會自動變更。`,
  notForBackground: "不能用於背景工作",
  now: (name) => `目前是${name}`,
  conversationOwn: "對話自己的模型",
  alsoDefault: "同時設為新對話的預設模型",
  chatOnlyDefault: (settings) => (
    <>
      你可以在這個對話中使用這個模型。如果也想設為預設模型，請先到{settings}
      查看會有什麼影響。
    </>
  ),
  notChanged: "這個對話的模型不會變更。已傳送的訊息不會重複傳送。草稿會保留。",
  changeDefault: "變更預設模型",
  choose: "選擇",
  startWith: (model) => `使用${model}開始新對話`,
  savedToPi:
    "會存成Pi自己的預設（~/.pi/agent/settings.json），因此透過SSH使用時也是同一個模型。已開啟的對話不會變更。",
  noModels: "無法讀取代理的模型清單。請檢查登入狀態。",
  loadingModels: "正在載入代理的模型…",
  saving: "正在儲存選擇…",
  confirming: "代理正在確認選擇…",
  confirmed: "已確認選擇。",
  defaultRefused: (reason) => `預設模型沒有變更：${reason}已還原先前的選擇。`,
  saveUncertain: "無法確認模型是否已儲存。請重試。",
  session: "目前的登入工作階段不允許儲存。請重新登入。",
  busy: "代理的設定正在使用中。請稍後再試。",
  notSaved: "代理沒有將這個選擇存為預設。",
  defaultModel: "預設模型",
  forNew: "用於新對話",
  defaultPaused: (name, standIn) =>
    `本站規則已暫停使用你的預設模型${name}。${standIn ? "在規則取消之前，新對話會使用上方的模型。規則取消後會恢復你的預設模型。" : "沒有其他已連接的模型可用。請連接允許的服務，或聯絡管理員。"}`,
  defaultBroken: (name, route, signIn) =>
    `${name}（${route}）上次沒有回應。請選擇其他預設模型，或在下方修正${signIn ? "登入" : "金鑰"}。`,
  thinkingLevelHidden: "· 推理強度",
  families: {
    fable: "能力最強，適合最困難的工作；速度最慢，費用最高。",
    opus: "擅長高難度的工作；費用偏高。",
    sonnet: "日常通用；比Opus更快、更便宜。",
    haiku: "最快也最便宜，適合簡短、單純的工作。",
    astra: "能力最強，適合最困難的工作；速度最慢，費用最高。",
    sol: "日常通用；比Astra更快、更便宜。",
    terra: "比Sol更輕量，適合更重視速度的時候。",
    luna: "最快也最便宜，適合簡短、單純的工作。",
  },
  thinkingAbout:
    "模型在回答前會思考多少。強度越高，越能應付困難的工作，但速度較慢，費用也較高。",
  thinkingShort: "強度越高越周全，但較慢也較貴。",
});
