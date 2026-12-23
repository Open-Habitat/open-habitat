import { locale } from "../../../i18n";
import { serverAIText } from "../../serverAI";

export default locale("zh-TW", serverAIText, {
  title: "此伺服器上的AI",
  region: "伺服器所在地",
  world: "模型範圍",
  regions: { global: "中國大陸以外", mainland_china: "中國大陸" },
  worlds: { cn: "中國模型", west: "西方模型", both: "兩者" },
  endpoints: {
    world: "全球",
    "mainland-china": "中國大陸",
    singapore: "新加坡",
    beijing: "北京",
  },
  accountRegion: "帳號地區",
  regionAndPlan: "帳號地區和方案",
  lead: "這項選擇會限制提供給新使用者的AI帳號，不會中斷或封鎖已在使用的模型。",
  china: "伺服器位於中國大陸時，初始設定只提供中國模型。",
  save: "儲存",
  saved: "已儲存。",
  loading: "正在載入AI設定…",
  unavailable: "無法取得AI設定。變更之前，請先重新讀取。",
  saveUnknown: "無法確認AI設定是否已儲存。請讀取目前的設定來確認。",
  retry: "重新讀取",
  refused: "伺服器拒絕了這項變更。",
  conflict:
    "請先變更初始設定的建議選項，或移除網站金鑰。目前的選擇不在這個模型範圍內。",
  open: "在伺服器設定中變更",
  summary: (region, world) => `${region} · ${world}`,
  plan: "訂閱金鑰",
  providerLink: "開啟供應商網站",
  billedBy: (name) => `訂閱費用由${name}收取。`,
  subscriptionNote:
    "不提供SuperGrok登入，因為其條款沒有明確涵蓋Habitat。Google AI Pro沒有適合這種使用方式的登入。",
});
