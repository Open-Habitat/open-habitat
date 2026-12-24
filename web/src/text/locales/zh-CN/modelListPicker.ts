import { locale } from "../../../i18n";
import { modelListPickerText } from "../../modelListPicker";

export default locale("zh-CN", modelListPickerText, {
  groups: {
    subscription: "订阅",
    key: "API密钥",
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
  addMore: "添加订阅或密钥",
  emptyTitle: "智能体还没有可用的模型。",
  emptyText: "在AI设置中连接订阅或API密钥，相应的模型就会显示在这里。",
  emptyReason: {
    paused: "管理员已暂停可用的AI服务。请联系管理员开放其中一项。",
    unknown: "无法检查AI服务的使用限制。请重试或联系管理员。",
    not_set_up: "未设置适合此用途的AI服务。请联系管理员检查服务设置。",
  },
  allOptions: "在AI设置中查看全部选项",
  claudeUnconfirmed: "登录尚未得到确认。请在AI设置中重新登录。",
});
