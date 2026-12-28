import { locale } from "../../../i18n";
import { scheduleMemoryText } from "../../scheduleMemory";

export default locale("zh-CN", scheduleMemoryText, {
  title: "早期对话笔记",
  lead: "这是智能体记住的内容。原始消息仍保留在对话中。",
  empty: "笔记中没有条目。",
  shortTail: "智能体的记忆中逐字保留的内容不足三天。",
  noRoom: "没能为一次常规运行腾出足够空间。",
  limit: {
    cost: () => "为了避免早期消息让后续运行费用过高，缩短了记忆。",
    route_headroom: (model) =>
      model
        ? `模型 ${model} 需要为下次运行留出空间。`
        : "模型需要为下次运行留出空间。",
    run_forecast: (model) =>
      model
        ? `根据以往运行的大小，在 ${model} 中为下次运行留出了空间。`
        : "根据以往运行的大小，为下次运行留出了空间。",
  },
  source: (number, date) => (date ? `原文（${date}）` : `原始条目 ${number}`),
  entryMissing: "无法打开原始条目。",
  corrected: "你已更正",
  correct: "更正",
  remove: "移除",
  correctPrompt: "更正智能体记住的内容",
  removePrompt: "从智能体的笔记中移除这条内容？原始消息会保留。",
  save: "保存更正",
  cancel: "取消",
  result: {
    saved: "已保存更正。",
    stale: "笔记已更改。请先打开最新笔记再更正。",
    busy: "智能体正忙。请等它空闲后再试。",
    failed: "无法更改笔记。",
    uncertain: "无法确认更改。请检查笔记后再试。",
  },
  share: "受邀的人可以看到以往的计划报告。下次运行将从新的私密对话开始。",
  ownerModelUnavailable: (model) => `无法使用 ${model}。你的消息尚未发送。`,
});
