import { locale } from "../../../i18n";
import { browserConversationText } from "../../browserConversation";

export default locale("zh-TW", browserConversationText, {
  archiveAfterTurnFailed: "對話未封存",
  archiveAfterTurnReason: (reason) => {
    const reasons: Record<string, string> = {
      interrupted: "封存前 Habitat 已重新啟動，或對話已停止。",
      question: "對話中還有未回答的問題。",
      agreement: "停止工作或結束分享需要你的同意。",
      wake: "對話還有尚未觸發的排程喚醒。",
      unverified: "Habitat 無法確認對話的狀態。",
      stop: "Habitat 無法確認對話已停止。",
      commit: "Habitat 無法儲存封存。",
      busy: "對話仍在處理，無法封存。",
      reply: "Habitat 無法確認已儲存完整的回覆。",
    };
    return reasons[reason] ?? "Habitat 未能完成封存。";
  },
  dismissNotice: "關閉",
  storageFull: "儲存空間已滿",
  storageFullDetail:
    "代理無法儲存對話，因此無法工作。請自行釋出空間：清空垃圾桶，或先刪除工作區，再從垃圾桶中刪除。之後代理就能清理其餘內容。",
  storageOpen: "儲存空間與垃圾桶",
  modelUnknown: "模型不明",
  attention: (title) => `代理需要你注意 · ${title}`,
  resting: "代理休息中。開始輸入就會喚醒。",
  waitTurn: "請等待代理結束本回合。",
  archived: "請先還原已封存的對話，再傳送訊息。",
  archiveUnknown: "無法確定封存狀態。請重新整理。",
  chooseOtherModel: "請在新對話的模型選單中選擇其他模型。",
  serverLost: "與伺服器的連線已中斷。草稿已保留。",
  statusStale: "狀態已過時。傳送前請先檢查對話狀態。",
  waitIdleUncertain: "尚未確認代理的狀態。請稍後再試。",
  waitIdle: "請等待確認代理已閒置。",
  waitConfirmed: "請等待狀態確認。",
  bashRefused: "指令未執行。上一個指令可能還在執行；請檢查狀態。",
  bashUncertain: "無法確定指令的結果。請檢查狀態；指令不會再次執行。",
  bashStopUncertain: "無法確定指令是否已停止。請檢查狀態；要求不會重新傳送。",
  bashNotStarted: (command) =>
    `指令${command}未執行：代理沒有啟動，或指令已收回。`,
  bashUnknown: (command) => `無法得知指令${command}的結果。指令不會再次執行。`,
  tool: "工具",
  bashRunning: "本機指令的輸出 · 執行中",
  bashOutput: "本機指令的輸出",
  extensionNotice: "擴充功能通知",
  agentStatus: "代理狀態",
  modelRetry: "Habitat正在重新嘗試取得回覆。",
  runs: (tool) => `正在執行${tool}`,
  thinking: "思考中",
  replying: "回覆中",
  conversations: "代理對話",
  agent: "代理",
  actions: "代理對話操作",
  startNew: "開始新的代理對話",
  chooseModelFirst: "請先選擇其他模型，再開始新對話。",
  sessionUnconfirmed: "無法確認你的登入工作階段。",
  sessionLoading: "正在載入你的登入工作階段。",
  createUncertain: "無法確定上次是否已建立對話。",
  creating: "正在建立。",
  serverLostShort: "與伺服器的連線已中斷。",
  loading: "正在載入對話…",
  awaitingArchive: "正在等待確認封存狀態。",
  loadingArchive: "正在載入封存狀態。",
  newConversation: "新對話",
  noControl: "無法使用控制功能。",
  rests: "休息中",
  modelSettings: "預設模型設定",
  workspace: "工作區",
  worktree: "工作樹",
  branch: "分支",
  unknown: "不明",
  model: "模型",
  agentDefault: "代理的預設值",
  thinkingLevel: "推理強度",
  control: "控制",
  browserControl: "由瀏覽器控制",
  notAvailable: "無法使用",
  started: "開始時間",
  nativeId: "原生ID",
  controlUnavailable: "無法使用控制功能",
  conversation: "對話",
  loadOlder: "載入更早的一頁歷史記錄",
  cutOff: "對話結尾遭到截斷",
  cutOffDetail:
    "目前顯示已完整儲存的訊息。原始檔案沒有變更。你可以在新對話中繼續。",
  sending: "傳送中",
  questionStale: "? 要求可能已過時，或無法確定是否送達。請檢查狀態。",
  questionUncertain: "? 無法得知代理是否已處理這項要求。請勿重新傳送。",
  stale: "對話狀態已過時",
  staleDetail: "目前顯示最後已知的歷史記錄。引導代理前，請先檢查狀態。",
  check: "檢查狀態",
  missed: "漏掉了部分事件",
  missedDetail: "即時事件的最後一段不完整。請查看原生歷史記錄。",
  eventsBeforeHistory: "已收到代理的事件；正在等待歷史記錄。",
  modelUnsupported: "無法使用所選的語言模型",
  chooseModel: "選擇其他模型",
  modelUnsupportedDetail:
    "代理回報，這個ChatGPT帳號不支援所選的模型。請選擇其他模型，再開始新對話。訊息不會重複傳送；草稿已保留。",
  recheck: "檢查對話狀態",
  sendUncertain: "無法得知代理是否收到訊息",
  openingResend: "重新傳送",
  openingRemove: "移除傳送紀錄",
  openingOtherTab: "請在傳送訊息的分頁操作，或關閉該分頁後在這裡重試。",
  openingMayHaveArrived:
    "訊息可能已經送達。重傳可能會產生重複訊息。移除傳送紀錄不會收回訊息。",
  sendUncertainDetail: (inField) =>
    inField
      ? "訊息文字在輸入框中。如果確認代理沒有收到，系統會自動重新傳送一次；否則不會重新傳送。訊息出現在對話中後，這則通知就會消失。"
      : "如果確認代理沒有收到，系統會自動重新傳送一次；否則不會重新傳送。訊息出現在對話中後，這則通知就會消失。",
  sendUncertainHeld: (inField) =>
    inField
      ? "訊息文字在輸入框中。系統不會自動重新傳送。訊息出現在對話中後，這則通知就會消失。"
      : "系統不會自動重新傳送。訊息出現在對話中後，這則通知就會消失。",
  sendUncertainFailed:
    "傳送時連線中斷。恢復連線後會檢查狀態；只有確認代理沒有收到訊息時，才會重新傳送。",
  sendStillUnknown: (time, inField) =>
    inField
      ? `已於${time}檢查：訊息沒有出現在對話中，也還無法確認代理沒有收到。訊息文字在輸入框中。`
      : `已於${time}檢查：訊息沒有出現在對話中，也還無法確認代理沒有收到。`,
  rechecking: "檢查中",
  historyUnavailable: "無法取得歷史記錄",
  historyUnavailableDetail:
    "剛才無法讀取這個對話已儲存的歷史記錄。內容沒有遺失，系統會自動重新讀取。",
  historyStillUnavailable: (time) =>
    `已於${time}檢查：仍然無法取得歷史記錄。內容沒有遺失，系統會繼續嘗試讀取。如果一直沒有恢復，請通知管理員。`,
  historyCut: "儲存途中空間用盡",
  historyCutDetail:
    "代理儲存這個對話時，儲存空間已滿，其中一則訊息因此遭到截斷，所以瀏覽器再也無法讀取這個對話。原始檔案沒有變更。請釋出空間或請管理員提供更多空間，以免再次發生，然後在新對話中繼續。",
  historyUnavailableSend: (inField) =>
    inField
      ? "因此也無法得知代理是否收到你的上一則訊息。系統不會自動重新傳送，訊息文字在輸入框中。"
      : "因此也無法得知代理是否收到你的上一則訊息。系統不會自動重新傳送。",
  wakePlaceholder: "輸入訊息來喚醒代理…",
  wakeWaitPlaceholder: "等待的工作結束後，代理會醒來…",
  undeliveredKept: "目前無法處理。訊息仍然保留。",
  keptNotSent: (reason) => `訊息未傳送：${reason}文字已放回輸入框。`,
  outboxFirst:
    "訊息未傳送：先前的訊息還在等待傳送，這則訊息不能插隊。請等佇列清空後再試。",
});
