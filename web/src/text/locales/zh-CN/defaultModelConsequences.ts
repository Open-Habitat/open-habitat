import { locale } from "../../../i18n";
import { defaultModelConsequencesText } from "../../defaultModelConsequences";

export default locale("zh-CN", defaultModelConsequencesText, {
  title: (model) => `如果将${model}设为默认模型`,
  lead: "新对话会使用此模型，除非工作区设置了自己的模型。",
  schedules: "你的计划",
  unavailable:
    "无法检查你的计划。如果某个计划沿用此默认模型，其下次运行将被阻止。",
  loading: "正在检查你的计划…",
  none: "你没有计划。",
  own: (model) => `自有模型：${model} · 不受此更改影响`,
  workspace: (model) => `工作区模型：${model} · 不受此更改影响`,
  next: (time) => `如果沿用此默认模型，将暂停，而不会在以下时间运行：${time}`,
  inherited: "如果沿用此默认模型，在为其选择合适的模型之前不会运行",
  blocked: "正在等待合适的模型",
  already: "已暂停",
  workers:
    "新的工作智能体和协助智能体的各轮工作，都需要支持后台工作的模型。正在进行的工作会继续使用原来的模型。",
  helpers:
    "此模型不会用于在后台生成图标或进展摘要。单独选择的合适的进展摘要模型仍然有效。",
  open: "打开计划",
  confirm: "设为默认",
  cancel: "取消",
});
