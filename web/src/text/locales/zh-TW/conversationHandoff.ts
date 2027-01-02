import { formatNumber, locale } from "../../../i18n";
import { conversationHandoffText } from "../../conversationHandoff";

export default locale("zh-TW", conversationHandoffText, {
  label: "建議的下一步",
  worker: "子代理",
  workerQuestion: (worker: string) => `${worker}正在等候回覆`,
  workerQuestions: (worker: string, others: number) =>
    `${worker}和另外${formatNumber(others)}個子代理正在等候回覆`,
  workerFinished: (worker: string) => `${worker}已完成工作`,
  workerStopped: (worker: string) => `${worker}已停止工作`,
  questionShort: (worker: string) => `等候回覆：${worker}`,
  questionsShort: (worker: string, total: string) =>
    `${total}個等候回覆：${worker}`,
  finishedShort: (worker: string) => `已完成：${worker}`,
  stoppedShort: (worker: string) => `已停止：${worker}`,
  workerContinue: "開始新的對話就能繼續工作。",
  workerDeadline: (time: string) => `還有${time}可以回覆`,
  continuesOn: (name) => `使用${name}繼續`,
  inspect: "顯示開場訊息",
  start: "在新對話中繼續",
  stay: "在這裡繼續",
  starting: "正在開啟後續對話…",
  arrived: (title) => `在新對話中繼續：${title}`,
  previous: "上一個對話",
  openingAuthor: "上一個對話的代理所寫的開場訊息",
  next: "開啟後續對話",
  continued: (title) => `工作在這個對話中繼續：${title}`,
  stopped: (names) => `已停止：${names}。`,
  opening: "正在確認開場訊息已儲存，之後才會封存上一個對話。",
  sourceKept:
    "上一個對話仍然開啟。你可以在那裡繼續，或查看新對話是否已開始。開場訊息不會重新傳送。",
  sourceKeptHere: "這個對話仍然開啟。開場訊息不會重新傳送。",
  handoff_start_failed: "後續對話沒有開始。你的草稿沒有變更。你可以重試。",
  handoff_capacity: "目前沒有名額給另一個對話。請停止其他對話，或在這裡繼續。",
  handoff_history_unavailable: "無法驗證這個對話的歷史記錄。沒有開始後續對話。",
  handoff_busy: "這個對話還在忙碌中。請等待本回合結束後再試。",
  handoff_process_active: "請等待背景處理程序完成後再試。處理程序沒有停止。",
  handoff_workers_full:
    "工作代理的接管次數過多，無法轉移這些工作代理。請在這裡繼續。",
  handoff_wake_pending:
    "這個對話中有一個已開始觸發的喚醒。請等它完成或將其取消，再切換對話。",
  handoff_work_unknown: "無法檢查進行中的工作。請在這裡繼續，或稍後再試。",
  handoff_model_unavailable:
    "無法使用後續對話的模型或推理強度。你可以在這裡繼續。",
  handoff_model_catalog_unavailable:
    "無法檢查有哪些模型可用。沒有開始後續對話。請稍後再試。",
  ruled: (why) => `${why}新對話沒有開始。`,
  handoff_stale: "這項建議已過時。請在這裡繼續。",
  handoff_unavailable: "這裡無法使用對話交接。",
  handoff_in_progress:
    "另一個分頁已經在開啟後續對話。請稍候；請勿重新傳送開場訊息。",
  unknown: "無法確認是否已切換。繼續之前，請先檢查對話。",
});
