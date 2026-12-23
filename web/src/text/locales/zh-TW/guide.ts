import { locale } from "../../../i18n";
import { guideText } from "../../guide";

export default locale("zh-TW", guideText, {
  guide: "指南",
  guideFor: (title) => `指南：${title}`,
  eyebrow: (page) => `指南 · ${page}`,
  close: "關閉指南",
  show: "顯示指南",
  hide: "隱藏指南",
  steps: "操作步驟",
  outcome: "你將得到",
  note: "這是操作說明，不代表代理的進度：Habitat不知道代理進行到哪一步。",
  allGoals: "← 所有目標",
  guideEyebrow: "指南",
});
