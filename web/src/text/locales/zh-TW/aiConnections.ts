import { locale } from "../../../i18n";
import { aiConnectionsText } from "../../aiConnections";

export default locale("zh-TW", aiConnectionsText, {
  availableSubscriptions: "連接訂閱",
  availableKeys: "新增API金鑰",
  otherChinese: "其他供應商：中國",
  otherWestern: "其他供應商：歐美",
  otherReason:
    "管理員預設採用另一個地區的模型供應商。你仍然可以用自己的帳號連接這些供應商，費用由供應商向你收取。",
  unavailable: "在中國大陸無法使用",
  unavailableReason: "這些供應商無法從此伺服器使用。",
  pausedRow: {
    provider:
      "已暫停：本站規則不允許使用此服務。登入資訊會保留，重新允許此服務後即可繼續使用。",
    own_key:
      "已暫停：本站規則不允許使用個人API金鑰。金鑰會保留，規則取消後即可繼續使用。",
    unavailable: "已暫停：無法讀取本站規則。請聯絡管理員。",
  },
  paused: "已暫停",
  unavailableRow: "無法從此伺服器使用。",
  subscriptionKey: "使用金鑰的訂閱",
  googleExistingOnly:
    "目前不提供新的Google AI Ultra連線，這裡只會顯示既有的連線。",
  superGrok: (apiAvailable) =>
    apiAvailable
      ? "不提供連接SuperGrok訂閱，因為xAI的條款沒有清楚說明能否搭配Pi使用。你可以改用API金鑰連接Grok。"
      : "不提供連接SuperGrok訂閱，因為xAI的條款沒有清楚說明能否搭配Pi使用。",
  bills: (name) => `由${name}向你收費。`,
  serviceSite: "供應商網站",
  serviceLink: (name) => `開啟供應商網站：${name}`,
  region: "你的帳號所屬地區",
  providerId: "Pi供應商ID",
  connectedRegion: (region) => `${region}（已連接）`,
  qwenConflict:
    "每個地區只能連接一個Qwen Token Plan。請先移除目前的方案，再連接另一個。",
  conflict: "這家供應商已經存有另一種憑證。金鑰沒有變更。",
  qwenLimit: "每個地區只能連接一個Qwen Token Plan。",
  notOffered: "無法再從這些設定加入這個連線。",
  retry: "重新檢查",
  catalogFailed: "無法確認有哪些供應商可用。",
  loading: "正在確認有哪些供應商可用…",
  add: (name) => `連接${name}`,
  plan: { personal: "個人方案", team: "團隊方案" },
});
