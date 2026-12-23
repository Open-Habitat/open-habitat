import { locale } from "../../../i18n";
import { heldMessagesText } from "../../heldMessages";

export default locale("zh-TW", heldMessagesText, {
  notSent: "訊息未傳送。文本已放回輸入框。",
  rejected: "代理拒絕了訊息。文本已放回輸入框。",
  undelivered:
    "代理沒有收到訊息：訊息在傳送給代理時中斷。文本和附件已放回輸入框。大型附件可能傳送時間過長；如果是這樣，請減少每次傳送的數量。",
  notDelivered: "訊息未發出。它已放回輸入框。",
  manyNotDelivered: "訊息均未發出。它們已放回輸入框。",
  alreadyTaken: "代理已經接收了該訊息。",
  stopUncertain:
    "無法確定是否已停止。在伺服器確認之前，訊息會繼續保留在佇列中。",
  restartFailed: "未能重新啟動代理。你的訊息已妥善保留。",
});
