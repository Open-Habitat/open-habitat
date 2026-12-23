import { locale } from "../../../i18n";
import { conversationActionsText } from "../../conversationActions";

export default locale("zh-TW", conversationActionsText, {
  dismissNotice: "關閉通知",
  readOnlyRefusal:
    "訊息未傳送，因為這個對話目前只能閱讀。文字已放回輸入框：請繼續這個對話，或開始新對話。",
  sendRefusal:
    "訊息未傳送，因為對話狀態已改變，例如代理已經開始工作。文字已放回輸入框：請重新傳送。如果代理正在工作，訊息會用來引導代理，或進入佇列。",
  queueRefusal:
    "訊息未傳送，因為代理的回合已經結束，或對話狀態已改變。文字已放回輸入框：請重新傳送。",
  creating: "正在建立 · 等待結果",
  closeEmptyFailed: "無法關閉上一個空白對話。請從清單中另外關閉。",
  createRefused: (reason) => `未建立新對話：${reason}`,
  createUncertain:
    "無法確定對話是否已建立。重試前請先重新整理；系統不會自動重新傳送要求。",
  createUnconfirmed: "無法確認你的登入工作階段。沒有建立任何內容。",
  awaitingAck: "訊息正在等待確認",
  awaitingNative: "訊息正在等待代理接受",
  sendError: "傳送失敗。正在自動檢查原本的訊息是否已獲確認。",
  queueRestored: "從佇列移除的訊息已放回輸入框。",
  queueEmpty: "佇列原本就是空的。",
  clearUncertain:
    "無法確定佇列是否已清空。請檢查狀態；因為沒有收到確認，訊息未放回輸入框。",
  sessionUnconfirmed: "無法確認你的登入工作階段。",
});
