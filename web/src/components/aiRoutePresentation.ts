import { liveText } from "../i18n";
import { aiConnectionsText } from "../text/aiConnections";
import { serverAIText } from "../text/serverAI";
import type { RegisteredModelRoute } from "./modelRoutes";

const t = liveText(serverAIText);
const services: Record<string, [string, string, string]> = {
  chatgpt: ["ChatGPT", "Ch", "OpenAI"],
  claude: ["Claude", "Cl", "Anthropic"],
  "glm-coding-plan": ["GLM Coding Plan", "GL", "Z.ai"],
  "minimax-m-plan": ["MiniMax M Plan", "MM", "MiniMax"],
  "kimi-code": ["Kimi Code", "Ki", "Moonshot AI"],
  "qwen-token-plan": ["Qwen Token Plan", "Qw", "Alibaba Cloud"],
  openai: ["OpenAI", "OA", "OpenAI"],
  anthropic: ["Anthropic", "An", "Anthropic"],
  deepseek: ["DeepSeek", "DS", "DeepSeek"],
  gemini: ["Google Gemini", "G", "Google"],
  "xai-grok": ["xAI Grok", "xA", "xAI"],
  moonshot: ["Kimi (Moonshot)", "Ki", "Moonshot AI"],
};

export const routePresentation = (r: RegisteredModelRoute) =>
  r.provider === "google-ai-ultra"
    ? ["Google AI Ultra", "G", "Google"]
    : (services[r.service] ?? [r.service, r.service.slice(0, 2), r.service]);
export const accountRegion = (r: RegisteredModelRoute) => t.endpoints[r.region];
const connectionText = liveText(aiConnectionsText);
export const accountRegionAndPlan = (r: RegisteredModelRoute) =>
  r.plan
    ? t.summary(accountRegion(r), connectionText.plan[r.plan])
    : accountRegion(r);
export const routeLabel = (r: RegisteredModelRoute) =>
  t.summary(routePresentation(r)[0], accountRegion(r));

export const routeProviderLink: Readonly<Record<string, string>> = {
  "openai-codex": "https://chatgpt.com/",
  "claude-bridge": "https://claude.ai/",
  "google-ai-ultra": "https://one.google.com/",
  "kimi-coding": "https://www.kimi.com/code/docs/en/",
  "qwen-token-plan-individual":
    "https://www.alibabacloud.com/help/en/model-studio/token-plan-personal-overview",
  "qwen-token-plan":
    "https://www.alibabacloud.com/help/en/model-studio/token-plan-team-overview",
  "qwen-token-plan-individual-cn":
    "https://help.aliyun.com/zh/model-studio/token-plan-personal-overview",
  "qwen-token-plan-cn":
    "https://help.aliyun.com/zh/model-studio/token-plan-team-overview",
  zai: "https://z.ai/subscribe",
  "zai-coding-cn": "https://bigmodel.cn/glm-coding",
  minimax: "https://platform.minimax.io",
  "minimax-cn": "https://platform.minimaxi.com",
  openai: "https://platform.openai.com",
  anthropic: "https://console.anthropic.com",
  google: "https://aistudio.google.com",
  xai: "https://console.x.ai",
  deepseek: "https://platform.deepseek.com",
  moonshotai: "https://platform.moonshot.ai",
  "moonshotai-cn": "https://platform.moonshot.cn",
};

const keyShapes: Record<string, [RegExp, string]> = {
  sk: [/^sk-[A-Za-z0-9_-]{20,200}(?![\s\S])/, "sk-"],
  google: [
    /^(?:AIza[A-Za-z0-9_-]{35}|AQ\.[A-Za-z0-9_-]{20,200})(?![\s\S])/,
    "AQ.",
  ],
  glm: [/^[A-Za-z0-9_-]{8,160}\.[A-Za-z0-9_-]{4,80}(?![\s\S])/, ""],
  minimax: [/^sk-cp-[A-Za-z0-9_-]{10,220}(?![\s\S])/, "sk-cp-"],
  xai: [/^xai-[A-Za-z0-9_-]{10,220}(?![\s\S])/, "xai-"],
  "kimi-code": [/^sk-kimi-[A-Za-z0-9_-]{10,220}(?![\s\S])/, "sk-kimi-"],
  qwen: [/^sk-sp-[A-Za-z0-9_-]{10,220}(?![\s\S])/, "sk-sp-"],
};

export const routeKeyPrefix = (r: RegisteredModelRoute) =>
  r.provider === "anthropic"
    ? "sk-ant-"
    : (keyShapes[r.key_shape ?? ""]?.[1] ?? "");
export const routeKeyFits = (r: RegisteredModelRoute, key: string) =>
  (keyShapes[r.key_shape ?? ""]?.[0].test(key) ?? false) &&
  key.startsWith("sk-ant-") === (r.provider === "anthropic");
