import { locale } from "../../../i18n";
import { browserConversationText } from "../../browserConversation";

export default locale("zh-TW", browserConversationText, {
  dismissNotice: "關閉",
  storageFull: "儲存空間已滿",
  storageFullDetail:
    "代理無法儲存對話，因此無法工作。請自行釋放空間：清空垃圾桶，或刪除一個工作區，再從垃圾桶中將其刪除。之後，代理可以清理其餘內容。",
  storageOpen: "儲存空間和垃圾桶",
  modelUnknown: "模型未知",
  attention: (title) => `代理需要你關注 · ${title}`,
  resting: "代理正在休眠。開始輸入即可喚醒。",
  waitTurn: "請等待代理的本回合工作結束。",
  archived: "請先從封存中恢復對話，再傳送訊息。",
  archiveUnknown: "無法確定封存狀態。請重新整理。",
  chooseOtherModel: "請在新對話的模型選擇器中選擇其他模型。",
  serverLost: "與伺服器的連線已斷開。草稿已保留。",
  statusStale: "狀態已過時。傳送前請檢查對話的狀態。",
  waitIdleUncertain: "尚未確認代理的狀態。請稍後重試。",
  waitIdle: "請等待確認代理處於空閒狀態。",
  waitConfirmed: "請等待狀態得到確認。",
  bashRefused: "指令未執行。上一條指令可能仍在執行；請檢查狀態。",
  bashUncertain: "無法確定指令的結果。請檢查狀態；指令不會再次執行。",
  bashStopUncertain:
    "無法確定指令是否已停止。請檢查狀態；停止請求不會重新傳送。",
  bashNotStarted: (command) =>
    `指令${command}未執行：代理沒有啟動，或者指令已被撤回。`,
  bashUnknown: (command) => `指令${command}的結果未知。它不會再次執行。`,
  tool: "工具",
  bashRunning: "本地指令的輸出 · 正在執行",
  bashOutput: "本地指令的輸出",
  extensionNotice: "擴充功能通知",
  agentStatus: "代理狀態",
  modelRetry: "Habitat正在重新嘗試獲取回覆。",
  runs: (tool) => `正在執行${tool}`,
  thinking: "正在思考",
  replying: "正在回覆",
  conversations: "代理對話",
  agent: "代理",
  actions: "代理對話操作",
  startNew: "開始新的代理對話",
  chooseModelFirst: "請先選擇其他模型，再開始新對話。",
  sessionUnconfirmed: "無法確認你的登入工作階段。",
  sessionLoading: "正在載入登入工作階段。",
  createUncertain: "無法確定上一次建立的結果。",
  creating: "正在建立。",
  serverLostShort: "與伺服器的連線已斷開。",
  loading: "正在載入對話…",
  awaitingArchive: "正在等待確認封存狀態。",
  loadingArchive: "正在載入封存狀態。",
  newConversation: "新對話",
  noControl: "控制功能不可用。",
  rests: "正在休眠",
  modelSettings: "預設模型設定",
  workspace: "工作區",
  worktree: "工作樹",
  branch: "分支",
  unknown: "未知",
  model: "模型",
  agentDefault: "代理的預設模型",
  thinkingLevel: "推理強度",
  control: "控制",
  browserControl: "瀏覽器控制",
  notAvailable: "不可用",
  started: "開始時間",
  nativeId: "原生識別符號",
  controlUnavailable: "控制功能不可用",
  conversation: "對話",
  loadOlder: "載入更早的一頁歷史記錄",
  cutOff: "對話的結尾被截斷",
  cutOffDetail:
    "目前顯示已完整儲存的訊息。原始檔案未作變更。你可以在新對話中繼續。",
  sending: "正在傳送",
  questionStale: "? 請求可能已過時，或無法確認是否已送達。請檢查狀態。",
  questionUncertain: "? 無法確定代理是否已處理該請求。請勿重新傳送。",
  stale: "對話的狀態已過時",
  staleDetail: "目前顯示最近已知的歷史記錄。操控代理前，請先檢查狀態。",
  check: "檢查狀態",
  missed: "遺漏了部分事件",
  missedDetail: "即時事件的末尾部分不完整。請檢視原生歷史記錄。",
  eventsBeforeHistory: "已收到代理的事件；正在等待歷史記錄。",
  modelUnsupported: "所選語言模型不可用",
  chooseModel: "選擇其他模型",
  modelUnsupportedDetail:
    "代理報告稱，此ChatGPT帳號不支援所選模型。請選擇其他模型並開始新對話。訊息不會重複傳送；草稿已保留。",
  recheck: "檢查對話的狀態",
  sendUncertain: "無法確定代理是否收到了訊息",
  sendUncertainDetail: (inField) =>
    inField
      ? "訊息的文本在輸入框中。如果確認代理沒有收到訊息，系統會自動重新傳送一次；否則不會重新傳送。訊息顯示在對話中後，此通知就會消失。"
      : "如果確認代理沒有收到訊息，系統會自動重新傳送一次；否則不會重新傳送。訊息顯示在對話中後，此通知就會消失。",
  sendUncertainHeld: (inField) =>
    inField
      ? "訊息的文本在輸入框中。它不會自動重新傳送。訊息顯示在對話中後，此通知就會消失。"
      : "訊息不會自動重新傳送。訊息顯示在對話中後，此通知就會消失。",
  sendUncertainFailed:
    "傳送時連線中斷。連線恢復後會檢查狀態；只有確認代理沒有收到訊息時，才會重新傳送。",
  sendStillUnknown: (time, inField) =>
    inField
      ? `檢查時間${time}：訊息沒有顯示在對話中，也尚未確認代理沒有收到它。訊息的文本在輸入框中。`
      : `檢查時間${time}：訊息沒有顯示在對話中，也尚未確認代理沒有收到它。`,
  rechecking: "正在檢查",
  historyUnavailable: "無法獲取歷史記錄",
  historyUnavailableDetail:
    "暫時無法讀取此對話已儲存的歷史記錄。沒有丟失任何內容，系統會自動重新讀取。",
  historyStillUnavailable: (time) =>
    `檢查時間${time}：仍無法獲取歷史記錄。沒有丟失任何內容，系統仍在嘗試讀取。如果一直無法恢復，請告知管理員。`,
  historyCut: "儲存時儲存空間已用盡",
  historyCutDetail:
    "代理儲存此對話時儲存空間已滿，其中一則訊息被截斷。因此，無法再在瀏覽器中閱讀此對話。原始檔案未作變更。請釋放空間或向管理員申請更多空間，以免再次發生這種情況，然後在新對話中繼續。",
  historyUnavailableSend: (inField) =>
    inField
      ? "因此，也無法確定代理是否收到了你的上一則訊息。它不會自動重新傳送，其文本在輸入框中。"
      : "因此，也無法確定代理是否收到了你的上一則訊息。它不會自動重新傳送。",
  wakePlaceholder: "輸入內容以喚醒代理…",
  keptNotSent: (reason) => `訊息未傳送：${reason}文本已放回輸入框。`,
  outboxFirst:
    "訊息未傳送：之前的訊息仍在等待傳送，這則訊息不能越過它們。請在佇列清空後重試。",
});
