import { locale } from "../../../i18n";
import { aiConnectionsText } from "../../aiConnections";

export default locale("zh-TW", aiConnectionsText, {
  availableSubscriptions: "連線訂閱",
  availableKeys: "新增API金鑰",
  otherChinese: "其他供應商：中國",
  otherWestern: "其他供應商：歐美",
  otherReason:
    "管理員將另一類模型服務設為了預設選項。你仍可使用自己的帳號連線這些供應商，費用由供應商向你收取。",
  unavailable: "在中國大陸不可用",
  unavailableReason: "無法從此伺服器使用這些供應商的服務。",
  unavailableRow: "無法從此伺服器使用。",
  subscriptionKey: "使用金鑰的訂閱",
  googleExistingOnly: "不支援新增Google AI Ultra連線。此處僅顯示已有的連線。",
  superGrok: (apiAvailable) =>
    apiAvailable
      ? "不支援連線SuperGrok訂閱，因為xAI的條款未明確是否允許在Pi中使用。你可以使用API金鑰連線Grok。"
      : "不支援連線SuperGrok訂閱，因為xAI的條款未明確是否允許在Pi中使用。",
  bills: (name) => `由${name}向你收費。`,
  serviceSite: "供應商網站",
  serviceLink: (name) => `開啟供應商網站：${name}`,
  region: "你的帳號所屬區域",
  providerId: "Pi供應商ID",
  connectedRegion: (region) => `${region}（已連線）`,
  qwenConflict:
    "每個區域只能連線一個Qwen Token Plan。請先移除目前方案，再連線另一個。",
  conflict: "此供應商已存有另一種型別的憑證。金鑰未變更。",
  qwenLimit: "每個區域只能連線一個Qwen Token Plan。",
  notOffered: "無法從這些設定中再次新增此連線。",
  retry: "重新檢查",
  catalogFailed: "無法檢查有哪些可用的供應商。",
  loading: "正在檢查可用的供應商…",
  add: (name) => `連線${name}`,
  plan: { personal: "個人方案", team: "團隊方案" },
});
