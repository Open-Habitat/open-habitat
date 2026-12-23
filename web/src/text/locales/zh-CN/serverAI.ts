import { locale } from "../../../i18n";
import { serverAIText } from "../../serverAI";

export default locale("zh-CN", serverAIText, {
  title: "此服务器上的AI",
  region: "服务器所在地",
  world: "模型范围",
  regions: { global: "中国大陆以外", mainland_china: "中国大陆" },
  worlds: { cn: "中国模型", west: "西方模型", both: "两者" },
  endpoints: {
    world: "全球",
    "mainland-china": "中国大陆",
    singapore: "新加坡",
    beijing: "北京",
  },
  accountRegion: "账号区域",
  regionAndPlan: "账号区域和套餐",
  lead: "此选择限制向新用户提供的AI账号类型，不会断开或阻止已在使用的模型。",
  china: "服务器位于中国大陆时，入门设置只提供中国模型。",
  save: "保存",
  saved: "已保存。",
  loading: "正在加载AI设置…",
  unavailable: "无法获取AI设置。请先重新读取，再进行更改。",
  saveUnknown: "无法确定AI设置是否已保存。请重新读取当前设置进行检查。",
  retry: "重新读取",
  refused: "服务器拒绝了更改。",
  conflict:
    "请先更改入门设置中的推荐选项，或移除站点密钥。当前选择不属于此模型范围。",
  open: "在服务器设置中更改",
  summary: (region, world) => `${region} · ${world}`,
  plan: "订阅密钥",
  providerLink: "打开提供商网站",
  billedBy: (name) => `订阅费用由${name}收取。`,
  subscriptionNote:
    "不提供SuperGrok登录，因为其条款未明确涵盖Habitat。Google AI Pro不提供适合此设置的登录方式。",
});
