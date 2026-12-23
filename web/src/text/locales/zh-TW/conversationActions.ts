import { locale } from "../../../i18n";
import { conversationActionsText } from "../../conversationActions";

export default locale("zh-TW", conversationActionsText, {
  dismissNotice: "關閉通知",
  readOnlyRefusal:
    "訊息未傳送，因為此對話目前為唯讀。文字已放回輸入框：請繼續此對話，或新對話。",
  sendRefusal:
    "訊息未傳送，因為對話狀態發生了變化，例如代理已經開始工作。文字已放回輸入框：請重新傳送。如果代理正在工作，訊息會作為引導傳送給它，或進入佇列。",
  queueRefusal:
    "訊息未傳送，因為代理的本回合工作已經結束，或對話狀態發生了變化。文字已放回輸入框：請重新傳送。",
  creating: "正在建立 · 等待結果",
  closeEmptyFailed: "未能關閉上一個空對話。請從列表中單獨關閉它。",
  createRefused: (reason) => `未建立新對話：${reason}`,
  createUncertain:
    "無法確定對話是否已建立。請先重新整理，再決定是否重試；請求不會自動重新傳送。",
  createUnconfirmed: "無法確認你的登入工作階段。未建立任何內容。",
  awaitingAck: "訊息正在等待確認",
  awaitingNative: "訊息正在等待代理接受",
  sendError: "傳送失敗。正在自動檢查原訊息是否已得到確認。",
  queueRestored: "從佇列中移除的訊息已放回輸入框。",
  queueEmpty: "佇列原本就是空的。",
  clearUncertain:
    "無法確定佇列是否已清空。請檢查狀態；由於沒有收到確認，訊息未放回輸入框。",
  sessionUnconfirmed: "無法確認你的登入工作階段。",
});
