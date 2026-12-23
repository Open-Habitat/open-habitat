import { locale } from "../../../i18n";
import { historyViewText } from "../../historyView";

export default locale("zh-TW", historyViewText, {
  turnFailures: {
    provider_transcript_damaged:
      "Claude連線自己的對話副本已損壞，例如因為寫入過程中磁碟已滿。你的訊息未被處理。請重新傳送：副本會根據完好的對話歷史記錄重建。",
    key_proxy_down:
      "伺服器的金鑰服務未執行。你的訊息未被處理。請讓管理員啟動金鑰服務，然後重新傳送訊息。",
    server_model_key_refused:
      "AI供應商拒絕了儲存在此伺服器上的模型金鑰。如果你在此對話中使用自己的Anthropic金鑰，請在「設定 › AI」中將其更換為限定於單個Anthropic工作區的金鑰。否則，請聯絡管理員。",
  },
  unclassifiedFailure: "本回合因錯誤而結束。",
  providerLimit: (route) => `已達到使用配額：${route}`,
  unknownProviderLimit: "已達到AI供應商的使用配額",
  providerLimitReset: (at) => `使用配額重置時間：${at}`,
  providerLimitClockReset: (time, zone) =>
    zone
      ? `使用配額將於${time}（${zone}）重置。日期未知。`
      : `使用配額將於${time}重置。日期和時區未知。`,
  providerUsageWarning: (route, window, percent) =>
    `${route} · ${window} · 已使用配額的${percent}%`,
  usageWindow: (window) =>
    window === "five_hour"
      ? "5小時週期"
      : window === "seven_day"
        ? "7天週期"
        : window,
  loading: "正在載入…",
  loadMoreBlock: "載入此內容塊的更多內容",
  loadBlock: "載入內容塊",
  blockFailed: "無法獲取內容塊",
  blockFailedDetail: "來源可能已變更。請刷新歷史記錄。",
  processEntryMissing: "無法獲取處理程序條目。",
  previewEdge: (tool) => `${tool} · 預覽位置`,
  head: "開頭",
  tail: "結尾",
  tailMissing: "結尾尚不可用；目前顯示已載入的開頭部分。",
  previewEnds: "預覽到此結束 · 可從原生內容塊讀取更多",
  image: (type) => `圖片 · ${type}`,
  unknownFormat: "未知格式",
  imageAlt: "代理訊息中的圖片",
  picturesCollapsed: (count, size) => `${count}張圖片，共${size}`,
  picturesCollapsedDetail: "只有開啟後才會載入，並且每次只加載一張。",
  openPictures: "開啟圖片",
  tool: "工具",
  toolArguments: (tool) => `${tool} · 引數`,
  unknownBlock: "未知內容塊（不顯示內容）",
  commandFailed: "無法獲取指令內容。請刷新歷史記錄。",
  commandPreviewEnds: "指令預覽到此結束。",
  fileFailed: "無法獲取檔案詳情。請刷新歷史記錄。",
  latestUpdate: "最近更新",
  result: "結果",
  localCommand: "你 · 本地指令",
  command: "指令",
  noOutput: "（無輸出）",
  outputTruncated: "代理截斷了本地指令的輸出 · 目前顯示可用部分",
  markers: {
    compaction: "對話已壓縮",
    context_edit: "上下文已編輯",
    branch_summary: "分支摘要",
    label: "標籤",
  },
  agentMarker: "代理的標記",
  processNotice: "處理程序通知",
  extensionMessage: "擴充功能訊息",
  noticeContent: "通知內容",
  agentEvent: "代理事件",
  unsupported: (type) => `不支援的內容 · ${type}`,
  unknownType: "未知",
  previewEndsShort: "預覽到此結束",
  collapseOutput: "收起輸出",
  showOutput: "顯示所有已載入的輸出",
  writerRunning: "寫入處理程序正在執行。",
  processUnconfirmed: "無法確認處理程序狀態。",
  notRunning: "未執行",
  running: "正在執行",
  processUnknown: "處理程序狀態未知",
  readOnly: "唯讀",
  workspace: "工作區",
  unknown: "未知",
  model: "模型",
  thinking: "推理強度",
  control: "控制",
  started: "開始時間",
  nativeId: "原生識別符號",
  restoreUnavailable: "確認歷史記錄和連線之前，無法恢復。",
  loadOlder: "載入更早的歷史記錄",
  cutOff: "對話結尾被截斷",
  cutOffDetail:
    "目前顯示已完整儲存的訊息。原始檔案未變更。你可以在新對話中繼續。",
  empty: "原生歷史記錄中還沒有訊息。",
  unavailable: "歷史記錄不可用",
  unavailableDetail:
    "來源缺失、已損壞，或在讀取過程中發生了變化。請重新整理快照。",
  recapNeedsContinue: "需要繼續對話才能生成進展摘要。",
  writerBlocks: "無法繼續：對話正由另一個處理程序寫入。",
  unproven: "無法確認是否可以繼續。請重新整理。",
  notFromBrowser: "無法在瀏覽器中控制此對話。",
  newConversation: "新對話",
});
