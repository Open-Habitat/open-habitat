import { locale } from "../../../i18n";
import { chatOnlyText } from "../../chatOnly";

export default locale("zh-CN", chatOnlyText, {
  mark: "仅限对话",
  showLimit: (plan) => `显示限制：${plan}`,
  limit: "不能用于计划运行、工作智能体，也不能用于后台生成图标和进展摘要。",
  uses: "此订阅的适用范围",
  chat: "你亲自参与的对话",
  schedules: "不能用于计划运行，包括“立即运行”",
  workers: "不能用于工作智能体或协助智能体的自动轮次",
  helpers: "不能用于后台生成图标或进展摘要",
  next: (model) =>
    `${model}将回复此对话中的下一条消息。你的默认模型、计划和正在进行的工作保持不变。`,
  modelWithMark: (label) => `${label} · 仅限对话`,
});
