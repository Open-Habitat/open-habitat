import { locale } from "../../../i18n";
import { guideText } from "../../guide";

export default locale("zh-CN", guideText, {
  guide: "指南",
  guideFor: (title) => `指南：${title}`,
  eyebrow: (page) => `指南 · ${page}`,
  close: "关闭指南",
  show: "显示指南",
  hide: "隐藏指南",
  steps: "操作步骤",
  outcome: "你将得到",
  note: "这是操作说明，不代表智能体的进度：Habitat不知道智能体进行到哪一步。",
  allGoals: "← 所有目标",
  guideEyebrow: "指南",
});
