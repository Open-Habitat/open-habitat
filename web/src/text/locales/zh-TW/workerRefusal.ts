import { locale } from "../../../i18n";
import { workerRefusalText } from "../../workerRefusal";

export default locale("zh-TW", workerRefusalText, {
  create: (title) => `工作代理未啟動：${title}`,
  resume: (title, round) => `協助代理 ${title} 的第 ${round} 個回合未啟動`,
  chatOnly: (model) =>
    `${model} 僅限聊天。正在進行的工作會繼續使用各自的模型。`,
  helperBlocked: (model) =>
    `${model} 僅限聊天。此協助代理無法使用這個方案繼續工作，先前的報告仍可查看。`,
  retry: (model) => `回覆：使用 ${model}`,
  newWorker: (model) => `回覆：用 ${model} 啟動新的工作代理`,
  retryReply: (run, model) =>
    `僅為工作代理 ${run} 未能啟動的任務使用 ${model}。不要變更任何預設設定。`,
  newWorkerReply: (run, round, model) =>
    `請讓新的工作代理使用 ${model} 完成協助代理 ${run} 未能啟動的第 ${round} 個回合的任務。不要變更該協助代理或任何預設設定。`,
  seeRefusal: "在對話中查看原因",
});
