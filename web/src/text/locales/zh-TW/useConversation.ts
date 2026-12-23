import { locale } from "../../../i18n";
import { useConversationText } from "../../useConversation";

export default locale("zh-TW", useConversationText, {
  loadFailed: "無法載入對話。請重試。",
  rejected: "代理未接受訊息。文本已放回輸入框：請重新傳送。",
  undelivered:
    "代理沒有收到訊息：傳送過程被中斷。文本和附件已放回輸入框。較大的附件可能需要過長的傳送時間；如果是這種情況，請減少每次傳送的數量。",
  pending: "訊息正在等待確認。正在重新檢查。",
  uncertain:
    "仍無法確認訊息是否已傳送。只有在確定代理沒有收到時，才會重新傳送。",
  movedOn:
    "由於對話在此期間已有新進展，訊息沒有重新傳送。文本已放回輸入框：如果仍然適用，請傳送。",
  continued: "繼續操作已得到確認。上一回合的結果不明確；請檢查原生歷史記錄。",
  controlGone: "已無法從這裡控制此對話。無法確認訊息是否已傳送。",
  disconnected: "連線已斷開。目前顯示的是最近一次已知的狀態。",
});
