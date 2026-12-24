import { locale } from "../../../i18n";
import { heldMessagesText } from "../../heldMessages";

export default locale("zh-TW", heldMessagesText, {
  notSent: "訊息未傳送。文字已放回輸入框。",
  rejected: "代理拒絕了訊息。文字已放回輸入框。",
  undelivered:
    "代理沒有收到訊息：轉交給代理時中斷了。文字和附件已放回輸入框。附件太大時，轉交可能會花太久；遇到這種狀況，請減少每次傳送的附件。",
  notDelivered: "訊息沒有送出，已放回輸入框。",
  manyNotDelivered: "這些訊息沒有送出，已放回輸入框。",
  alreadyTaken: "代理已經收下這則訊息。",
  stopNotDone: "未能停止這則等待中的訊息。",
  stopLeft: "離開對話前，停止請求未送出。",
  stopUncertain: "無法確認是否已停止。伺服器確認之前，訊息會繼續保留。",
  restartFailed: "無法重新啟動代理。你的訊息都還在。",
});
