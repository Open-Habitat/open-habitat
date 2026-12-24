import { locale } from "../../../i18n";
import { workerRefusalText } from "../../workerRefusal";

export default locale("zh-TW", workerRefusalText, {
  create: (title) => `工作代理未啟動：${title}`,
  resume: (title, round) => `協助代理 ${title} 的第 ${round} 個回合未啟動`,
  chatOnly: (model) =>
    `${model} 僅限聊天。正在進行的工作會繼續使用各自的模型。`,
  helperBlocked: (model) =>
    `${model} 僅限聊天。此協助代理無法使用這個方案繼續工作，先前的報告仍可查看。`,
  other: "選擇其他模型",
  sendChoice: "送出選擇",
  cancel: "取消",
  launchArgs: (model, key) =>
    `使用未固定模型的 Pi 設定檔，並傳入 \`--model-fallback ${model}\` 和 \`--idempotency-key ${key}\`。`,
  selected: (model) => `你選了 ${model}。`,
  noModel: "沒有可供工作代理使用的模型。請在設定中連接支援背景工作的模型。",
  catalogUnavailable: "無法確認哪些模型可供工作代理使用。請在設定中檢查連線。",
  settings: "AI設定",
  retryReply: (run, model) =>
    `僅為工作代理 ${run} 未能啟動的任務使用 ${model}。向 Taskfleet 發出新的啟動請求，並使用新的冪等鍵；舊鍵會傳回先前的拒絕結果。不要變更任何預設設定。`,
  newWorkerReply: (run, round, model) =>
    `請讓新的工作代理使用 ${model} 完成協助代理 ${run} 未能啟動的第 ${round} 個回合的任務。為新的 Taskfleet 啟動請求使用新的冪等鍵。不要變更該協助代理或任何預設設定。`,
  seeRefusal: "在對話中查看原因",
});
