import { locale } from "../../../i18n";
import { workerRefusalText } from "../../workerRefusal";

export default locale("zh-CN", workerRefusalText, {
  create: (title) => `工作智能体未启动：${title}`,
  resume: (title, round) => `协助智能体 ${title} 的第 ${round} 轮未启动`,
  chatOnly: (model) =>
    `${model} 仅限聊天。正在进行的工作会继续使用各自的模型。`,
  helperBlocked: (model) =>
    `${model} 仅限聊天。此协助智能体无法使用该方案继续工作，之前的报告仍可查看。`,
  other: "选择其他模型",
  sendChoice: "发送选择",
  cancel: "取消",
  launchArgs: (model, key) =>
    `使用未固定模型的 Pi 配置档，并传入 \`--model-fallback ${model}\` 和 \`--idempotency-key ${key}\`。`,
  selected: (model) => `你选择了 ${model}。`,
  noModel: "没有可供工作智能体使用的模型。请在设置中连接支持后台工作的模型。",
  catalogUnavailable:
    "无法确认哪些模型可供工作智能体使用。请在设置中检查连接。",
  settings: "AI设置",
  retryReply: (run, model) =>
    `仅为工作智能体 ${run} 未能启动的任务使用 ${model}。向 Taskfleet 发起新的启动请求，并使用新的幂等键；旧键会返回先前的拒绝结果。不要更改任何默认设置。`,
  newWorkerReply: (run, round, model) =>
    `请让新的工作智能体使用 ${model} 完成协助智能体 ${run} 未能启动的第 ${round} 轮任务。为新的 Taskfleet 启动请求使用新的幂等键。不要更改该协助智能体或任何默认设置。`,
  seeRefusal: "在对话中查看原因",
});
