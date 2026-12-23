import { locale } from "../../../i18n";
import { conversationHandoffText } from "../../conversationHandoff";

export default locale("zh-TW", conversationHandoffText, {
  label: "建議的下一步",
  continuesOn: (name) => `使用${name}繼續`,
  inspect: "顯示開場訊息",
  start: "在新對話中繼續",
  stay: "在此繼續",
  starting: "正在開啟後續對話…",
  previous: "上一個對話",
  openingAuthor: "上一個對話中的代理撰寫的開場訊息",
  next: "開啟後續對話",
  continued: (title) => `工作將在以下對話中繼續：${title}`,
  opening: "正在確認開場訊息已儲存，然後再封存上一個對話。",
  sourceKept:
    "上一個對話仍處於開啟狀態。你可以在那裡繼續，或檢視新對話是否已啟動。開場訊息不會重新傳送。",
  sourceKeptHere: "此對話仍處於開啟狀態。開場訊息不會重新傳送。",
  handoff_start_failed:
    "後續對話未能啟動。此對話和你的草稿保持不變。你可以重試。",
  handoff_capacity: "目前沒有名額再開啟一個對話。請停止其他對話，或在此繼續。",
  handoff_history_unavailable: "無法驗證此對話的歷史記錄。未啟動後續對話。",
  handoff_busy: "此對話仍在忙碌。請等待本回合結束後重試。",
  handoff_process_active:
    "請等待背景處理程序完成後重試。該處理程序沒有被停止。",
  handoff_workers_full: "工作代理的接管次數過多，無法轉移它們。請在此繼續。",
  handoff_wake_pending:
    "之前的一次喚醒可能已在此觸發。請等待它完成或將其取消，然後再切換。",
  handoff_work_unknown: "無法檢查正在進行的工作。請在此繼續，或稍後重試。",
  handoff_model_unavailable:
    "後續對話所選的模型或推理強度不可用。你可以在此對話中繼續。",
  handoff_model_catalog_unavailable:
    "無法確認有哪些模型可用。未啟動後續對話，請稍後重試。",
  handoff_stale: "此建議已過時。請在此繼續。",
  handoff_unavailable: "此對話不支援轉到新對話繼續。",
  handoff_in_progress:
    "另一個分頁已在開啟後續對話。請稍候；不要重新傳送開場訊息。",
  unknown: "無法確認切換是否成功。繼續之前，請檢查對話的狀態。",
});
