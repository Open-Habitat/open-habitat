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
  accountRegion: "帳號區域",
  regionAndPlan: "帳號區域和方案",
  lead: "此選擇限制向新使用者提供的AI帳號型別，不會斷開或阻止已在使用的模型。",
  china: "伺服器位於中國大陸時，初始設定只提供中國模型。",
  save: "儲存",
  saved: "已儲存。",
  loading: "正在載入AI設定…",
  unavailable: "無法獲取AI設定。請先重新讀取，再進行變更。",
  saveUnknown: "無法確定AI設定是否已儲存。請重新讀取目前設定進行檢查。",
  retry: "重新讀取",
  refused: "伺服器拒絕了變更。",
  conflict:
    "請先變更初始設定中的推薦選項，或移除網站金鑰。目前選擇不屬於此模型範圍。",
  open: "在伺服器設定中變更",
  summary: (region, world) => `${region} · ${world}`,
  plan: "訂閱金鑰",
  providerLink: "開啟供應商網站",
  billedBy: (name) => `訂閱費用由${name}收取。`,
  subscriptionNote:
    "不提供SuperGrok登入，因為其條款未明確涵蓋Habitat。Google AI Pro不提供適合此設定的登入方式。",
});
