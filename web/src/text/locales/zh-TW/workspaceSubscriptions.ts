import { locale } from "../../../i18n";
import { workspaceSubscriptionsText } from "../../workspaceSubscriptions";

export default locale("zh-TW", workspaceSubscriptionsText, {
  title: "訂閱",
  personal: "個人登入",
  name: "訂閱名稱",
  add: "新增 ChatGPT 登入",
  connect: "重新連線",
  openDevice: "開啟 ChatGPT 並輸入代碼",
  waiting: "正在等待登入…",
  cancel: "取消",
  empty: "沒有工作區",
  change: (workspace: string) => `為 ${workspace} 選擇登入`,
  choose: "選擇工作區的登入",
  chooseHint: "選擇登入後即可開始對話。",
  usage: "用量：未知",
  busy: "變更登入前，請先停止此工作區的對話與其他工作。",
  changed: "工作區的登入已變更。請確認目前的選擇後再試一次。",
  mismatch: "你登入了另一個 ChatGPT 帳號。原有登入未變更。",
  duplicate: "此 ChatGPT 帳號已在使用中。",
  blocked: "請在設定中檢查此工作區的登入。",
  readOnly: "此對話屬於先前的登入。你可以閱讀它，也可以開始新對話。",
  unavailable: "無法確認工作區的登入。未傳送任何內容。",
  restricted: "使用個別登入時無法執行此操作。",
  transfer: "這兩個對話使用不同的登入。文字未轉移。",
  expired: "代碼已過期。請重新開始登入。",
  reconnectRequired: "需要重新登入",
});
