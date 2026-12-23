import { locale } from "../../../i18n";
import { aiConnectionsText } from "../../aiConnections";

export default locale("zh-CN", aiConnectionsText, {
  availableSubscriptions: "连接订阅",
  availableKeys: "添加API密钥",
  otherChinese: "其他提供商：中国",
  otherWestern: "其他提供商：欧美",
  otherReason:
    "管理员将另一类模型服务设为了默认选项。你仍可使用自己的账号连接这些提供商，费用由提供商向你收取。",
  unavailable: "在中国大陆不可用",
  unavailableReason: "无法从此服务器使用这些提供商的服务。",
  pausedRow: {
    provider:
      "已暂停：本站规则不允许使用此服务。登录信息会保留，重新允许该服务后即可继续使用。",
    own_key:
      "已暂停：本站规则不允许使用个人API密钥。密钥会保留，规则取消后即可继续使用。",
    unavailable: "已暂停：无法读取本站规则。请联系管理员。",
  },
  paused: "已暂停",
  unavailableRow: "无法从此服务器使用。",
  subscriptionKey: "使用密钥的订阅",
  googleExistingOnly: "不支持新建Google AI Ultra连接。此处仅显示已有的连接。",
  superGrok: (apiAvailable) =>
    apiAvailable
      ? "不支持连接SuperGrok订阅，因为xAI的条款未明确是否允许在Pi中使用。你可以使用API密钥连接Grok。"
      : "不支持连接SuperGrok订阅，因为xAI的条款未明确是否允许在Pi中使用。",
  bills: (name) => `由${name}向你收费。`,
  serviceSite: "提供商网站",
  serviceLink: (name) => `打开提供商网站：${name}`,
  region: "你的账号所属区域",
  providerId: "Pi提供商ID",
  connectedRegion: (region) => `${region}（已连接）`,
  qwenConflict:
    "每个区域只能连接一个Qwen Token Plan。请先移除当前套餐，再连接另一个。",
  conflict: "此提供商已存有另一种类型的凭据。密钥未更改。",
  qwenLimit: "每个区域只能连接一个Qwen Token Plan。",
  notOffered: "无法从这些设置中再次添加此连接。",
  retry: "重新检查",
  catalogFailed: "无法检查有哪些可用的提供商。",
  loading: "正在检查可用的提供商…",
  add: (name) => `连接${name}`,
  plan: { personal: "个人套餐", team: "团队套餐" },
});
