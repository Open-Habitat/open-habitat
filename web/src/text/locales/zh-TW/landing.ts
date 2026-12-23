import { locale } from "../../../i18n";
import { landingText } from "../../landing";

export default locale("zh-TW", landingText, {
  connecting: "正在連線伺服器…",
  greeting: (name) => `${name}，你好。正在獲取你的工作區…`,
  slow: "連線時間比平時長。仍在等待；你可以讓此頁面保持開啟。",
  failedTitle: "無法連線",
  failedDetail: "暫時無法顯示你的工作區。這並不意味著它們已丟失。",
  answerTitle: "無法讀取你的工作區",
  answerDetail: "問題不在你的網路連線。如果問題持續存在，請告知伺服器管理員。",
  identityTitle: "無法確認你的登入狀態",
  identityDetail:
    "此頁面無法確認應顯示誰的工作區，因此沒有顯示任何內容。如果另一個分頁使用不同的帳號登入，就可能出現這種情況。",
  offline: "你的裝置報告它處於離線狀態。",
  waiting: "正在等待你的裝置重新聯網。",
  stopped: "已停止自動重試。你可以自行重試。",
  countdown: (seconds) => `${seconds}秒後重試`,
  trying: "正在重試…",
  signIn: "重新登入",
  retry: "立即重試",
});
