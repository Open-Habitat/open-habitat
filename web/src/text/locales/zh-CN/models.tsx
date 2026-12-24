import { locale } from "../../../i18n";
import { modelsText } from "../../models";

export default locale("zh-CN", modelsText, {
  routes: {
    "openai-codex": "ChatGPT订阅",
    "claude-bridge": "Claude订阅",
    "google-ai-ultra": "Google AI Ultra套餐",
    openai: "OpenAI API",
    anthropic: "Anthropic API",
    deepseek: "DeepSeek API",
    google: "Google Gemini API",
  },
  notChosen: "未选择",
  loading: "正在加载…",
  automatic: "自动",
  fieldLabel: (label, auto, name, route, thinking) =>
    `${label}：${auto ? "自动，" : ""}${name}${route ? `，${route}` : ""}${thinking ? `，推理强度${thinking}` : ""}`,
  close: "关闭",
  summary: (model, thinking) => `${model} · 推理强度${thinking}`,
  modelUnknown: "模型未知",
  unknown: "未知",
  unavailable: "不可用",
  refusedTitle: "模型提供商拒绝以此凭据使用该模型。请选择其他模型。",
  currentBroken: "当前模型无法在你的账号上使用。开始新对话前，请选择其他模型。",
  oldRefusal: "模型被拒绝超过一周后，可以再次选择。你的订阅可能已有变化。",
  older: (n) => `旧版模型（${n}）`,
  thinking: "推理强度",
  supportedLevel: (level) => `模型支持的强度：${level}`,
  catalogUnavailable:
    "无法读取智能体的模型列表。当前只显示对话中出现过的模型。请在“设置”中检查登录状态。",
  ai: "AI",
  provider: "模型提供商",
  claudeUnavailable: "Claude订阅不可用：登录尚未得到确认。",
  aiSettings: "AI设置",
  savedDefault: (route) => `已保存的默认模型：${route}。`,
  currentDefault: (route) => `智能体当前的默认设置：${route}。它不会自动更改。`,
  notForBackground: "不能用于后台工作",
  now: (name) => `当前为${name}`,
  conversationOwn: "对话自己的模型",
  alsoDefault: "同时设为新对话的默认模型",
  chatOnlyDefault: (settings) => (
    <>
      你可以在此对话中使用该模型。如果还想将其设为默认模型，请先在{settings}
      中查看影响。
    </>
  ),
  notChanged: "此对话的模型不会更改。已发送的消息不会重复发送。草稿会保留。",
  changeDefault: "更改默认模型",
  choose: "选择",
  startWith: (model) => `使用${model}开始新对话`,
  savedToPi:
    "保存为Pi自身的默认设置（~/.pi/agent/settings.json），因此通过SSH使用时也是同一模型。已打开的对话不会更改。",
  noModels: "无法读取智能体的模型列表。请检查登录状态。",
  loadingModels: "正在加载智能体的模型…",
  saving: "正在保存选择…",
  confirming: "智能体正在确认选择…",
  confirmed: "选择已确认。",
  defaultRefused: (reason) => `默认模型未更改：${reason}已恢复之前的选择。`,
  saveUncertain: "无法确认模型是否已保存。请重试。",
  session: "登录会话不允许保存。请重新登录。",
  busy: "智能体的设置正被占用。请稍后重试。",
  notSaved: "智能体未将该选择保存为默认设置。",
  defaultModel: "默认模型",
  forNew: "用于新对话",
  defaultPaused: (name, standIn) =>
    `本站规则已暂停使用你的默认模型${name}。${standIn ? "在规则取消之前，新对话将使用上面的模型。规则取消后会恢复你的默认模型。" : "没有其他已连接的模型可用。请连接允许的服务，或联系管理员。"}`,
  defaultBroken: (name, route, signIn) =>
    `${name}（${route}）上次没有响应。请选择其他默认模型，或在下方修复${signIn ? "登录" : "密钥"}。`,
  thinkingLevelHidden: "· 推理强度",
  families: {
    fable: "能力最强，适合最困难的工作；速度最慢，费用最高。",
    opus: "擅长要求较高的工作；费用较高。",
    sonnet: "适合日常使用的通用模型；比Opus更快、更便宜。",
    haiku: "速度最快，费用最低，适合简短、简单的任务。",
    astra: "能力最强，适合最困难的工作；速度最慢，费用最高。",
    sol: "适合日常使用的通用模型；比Astra更快、更便宜。",
    terra: "比Sol更轻量，适合更看重速度的情形。",
    luna: "速度最快，费用最低，适合简短、简单的任务。",
  },
  thinkingAbout:
    "模型在回答前进行多少思考。较高的强度有助于完成困难的工作，但速度更慢，费用更高。",
  thinkingShort: "强度越高，回答越周全，但速度更慢，费用更高。",
});
