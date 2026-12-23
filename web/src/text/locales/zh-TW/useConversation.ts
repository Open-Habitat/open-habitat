import { locale } from "../../../i18n";
import { useConversationText } from "../../useConversation";

export default locale("zh-TW", useConversationText, {
  loadFailed: "無法載入對話。請重試。",
  rejected: "代理沒有接受訊息。文字已放回輸入框：請重新傳送。",
  undelivered:
    "代理沒有收到訊息：轉交給代理時中斷了。文字和附件已放回輸入框。附件太大時，轉交可能會花太久；遇到這種狀況，請減少每次傳送的附件。",
  pending: "訊息正在等待確認。正在重新檢查。",
  uncertain:
    "仍然無法確認訊息是否已傳送。只有在確定代理沒有收到時，才會重新傳送。",
  movedOn:
    "對話在這段期間已有新進展，因此沒有重新傳送訊息。文字在輸入框中：如果仍然適用，請傳送。",
  continued: "已確認繼續對話。上一回合的結果不明；請查看原生歷史記錄。",
  controlGone: "已無法從這裡控制這個對話。無法確認訊息是否已傳送。",
  disconnected: "連線中斷。目前顯示最後一次已知的狀態。",
});
