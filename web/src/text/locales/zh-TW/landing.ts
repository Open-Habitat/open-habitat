import { locale } from "../../../i18n";
import { landingText } from "../../landing";

export default locale("zh-TW", landingText, {
  connecting: "正在連線到伺服器…",
  greeting: (name) => `${name}，你好。正在取得你的工作區…`,
  slow: "連線時間比平常久。仍在等待中，你可以讓這個頁面保持開啟。",
  failedTitle: "無法連線",
  failedDetail: "目前還無法顯示你的工作區。這不代表工作區已經消失。",
  answerTitle: "無法讀取你的工作區",
  answerDetail: "問題不在你的連線。如果持續發生，請告知伺服器管理員。",
  identityTitle: "無法確認你的登入狀態",
  identityDetail:
    "此頁面無法確認該顯示誰的工作區，因此沒有顯示任何內容。如果在另一個分頁使用不同的帳號登入，就可能發生這種狀況。",
  offline: "你的裝置回報目前處於離線狀態。",
  waiting: "正在等待你的裝置恢復連線。",
  stopped: "已停止自動重試。你可以自行再試一次。",
  countdown: (seconds) => `${seconds}秒後重試`,
  trying: "正在重試…",
  signIn: "重新登入",
  retry: "立即重試",
});
