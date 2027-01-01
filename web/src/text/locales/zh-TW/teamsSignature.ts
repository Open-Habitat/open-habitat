import { locale } from "../../../i18n";
import { teamsSignatureText } from "../../teamsSignature";

export default locale("zh-TW", teamsSignatureText, {
  on: "開啟",
  off: "關閉",
  loading: "正在載入 Teams 設定…",
  empty: "代理程式無法使用你的任何帳戶傳送 Teams 訊息。",
  loadFailed: "無法載入 Teams 設定。",
  saveFailed: "無法確認變更。請再試一次，或重新開啟此頁面查看設定。",
});
