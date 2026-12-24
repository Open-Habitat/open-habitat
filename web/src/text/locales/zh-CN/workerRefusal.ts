import { locale } from "../../../i18n";
import { workerRefusalText } from "../../workerRefusal";

export default locale("zh-CN", workerRefusalText, {
  create: (title) => `工作智能体未启动：${title}`,
  resume: (title, round) => `协助智能体 ${title} 的第 ${round} 轮未启动`,
  chatOnly: (model) =>
    `${model} 仅限聊天。正在进行的工作会继续使用各自的模型。`,
  helperBlocked: (model) =>
    `${model} 仅限聊天。此协助智能体无法使用该方案继续工作，之前的报告仍可查看。`,
  retry: (model) => `回复：使用 ${model}`,
  newWorker: (model) => `回复：用 ${model} 启动新的工作智能体`,
  retryReply: (run, model) =>
    `仅为工作智能体 ${run} 未能启动的任务使用 ${model}。不要更改任何默认设置。`,
  newWorkerReply: (run, round, model) =>
    `请让新的工作智能体使用 ${model} 完成协助智能体 ${run} 未能启动的第 ${round} 轮任务。不要更改该协助智能体或任何默认设置。`,
  seeRefusal: "在对话中查看原因",
});
