import { locale } from "../../../i18n";
import { historyViewText } from "../../historyView";

export default locale("zh-TW", historyViewText, {
  turnFailures: {
    provider_transcript_damaged:
      "Claude連線自己的對話副本已損毀，可能是寫入時磁碟已滿等原因造成。你的訊息沒有處理。請重新傳送：副本會依據完好的對話歷史記錄重建。",
    key_proxy_down:
      "伺服器的金鑰服務沒有在執行。你的訊息沒有處理。請管理員啟動金鑰服務，然後重新傳送訊息。",
    server_model_key_refused:
      "AI供應商拒絕了存放在這台伺服器上的模型金鑰。如果你在這個對話中使用自己的Anthropic金鑰，請到「設定 › AI」換成限定單一Anthropic工作區的金鑰。否則請聯絡管理員。",
  },
  unclassifiedFailure: "本回合因發生錯誤而結束。",
  providerLimit: (route) => `已達用量上限：${route}`,
  unknownProviderLimit: "已達AI供應商的用量上限",
  providerLimitReset: (at) => `用量上限重設時間：${at}`,
  providerLimitClockReset: (time, zone) =>
    zone
      ? `用量上限會在${time}（${zone}）重設。日期不明。`
      : `用量上限會在${time}重設。日期和時區不明。`,
  providerUsageWarning: (route, window, percent) =>
    `${route} · ${window} · 已使用用量上限的${percent}%`,
  usageWindow: (window) =>
    window === "five_hour"
      ? "5小時週期"
      : window === "seven_day"
        ? "7天週期"
        : window,
  loading: "正在載入…",
  loadMoreBlock: "載入這個區塊的更多內容",
  loadBlock: "載入區塊內容",
  blockFailed: "無法取得區塊內容",
  blockFailedDetail: "來源可能已變更。請重新整理歷史記錄。",
  processEntryMissing: "無法取得處理程序的記錄。",
  previewEdge: (tool) => `${tool} · 預覽位置`,
  head: "開頭",
  tail: "結尾",
  tailMissing: "還無法取得結尾；目前顯示已載入的開頭。",
  previewEnds: "預覽到此為止 · 可從原生區塊讀取更多內容",
  image: (type) => `圖片 · ${type}`,
  unknownFormat: "格式不明",
  imageAlt: "代理訊息中的圖片",
  picturesCollapsed: (count, size) => `${count}張圖片，共${size}`,
  picturesCollapsedDetail: "開啟後才會載入，而且一次只載入一張。",
  openPictures: "開啟圖片",
  tool: "工具",
  toolArguments: (tool) => `${tool} · 參數`,
  unknownBlock: "不明的內容區塊（不顯示內容）",
  commandFailed: "無法取得指令內容。請重新整理歷史記錄。",
  commandPreviewEnds: "指令預覽到此為止。",
  fileFailed: "無法取得檔案的詳細資料。請重新整理歷史記錄。",
  latestUpdate: "最近更新",
  result: "結果",
  localCommand: "你 · 本機指令",
  command: "指令",
  noOutput: "（沒有輸出）",
  outputTruncated: "代理截短了本機指令的輸出 · 目前顯示可取得的部分",
  markers: {
    compaction: "對話已壓縮",
    context_edit: "上下文已編輯",
    branch_summary: "分支摘要",
    label: "標籤",
  },
  agentMarker: "代理的標記",
  processNotice: "處理程序通知",
  extensionMessage: "擴充功能的訊息",
  noticeContent: "通知內容",
  agentEvent: "代理事件",
  unsupported: (type) => `不支援的內容 · ${type}`,
  unknownType: "不明",
  previewEndsShort: "預覽到此為止",
  collapseOutput: "收合輸出",
  showOutput: "顯示所有已載入的輸出",
  writerRunning: "有程式正在寫入對話。",
  processUnconfirmed: "無法確認處理程序的狀態。",
  notRunning: "未執行",
  running: "執行中",
  processUnknown: "處理程序狀態不明",
  readOnly: "唯讀",
  workspace: "工作區",
  unknown: "不明",
  model: "模型",
  thinking: "推理強度",
  control: "控制",
  started: "開始時間",
  nativeId: "原生ID",
  restoreUnavailable: "確認歷史記錄和連線之前，無法還原。",
  loadOlder: "載入較舊的歷史記錄",
  cutOff: "對話的結尾遭到截斷",
  cutOffDetail:
    "目前顯示完整儲存的訊息。原始檔案沒有變更。你可以在新對話中繼續。",
  empty: "原生歷史記錄中還沒有訊息。",
  unavailable: "無法取得歷史記錄",
  unavailableDetail: "來源遺失、已損毀，或在讀取時有變更。請重新整理快照。",
  recapNeedsContinue: "必須先繼續對話，才能產生進展摘要。",
  writerBlocks: "無法繼續：有其他程式正在寫入這個對話。",
  unproven: "無法確認是否可以繼續。請重新整理。",
  notFromBrowser: "無法從瀏覽器控制這個對話。",
  newConversation: "新對話",
});
