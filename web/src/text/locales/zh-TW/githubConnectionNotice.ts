import { locale } from "../../../i18n";
import { githubConnectionNoticeText } from "../../githubConnectionNotice";

export default locale("zh-TW", githubConnectionNoticeText, {
  reconnected: (login) =>
    `GitHub已連線${login ? `，帳號為${login}` : ""}。請讓代理重試。`,
  returned: "GitHub連線已恢復。",
  verifying: "GitHub拒絕了一次你的授權。Habitat會重新檢查。",
  retrying: (attempt, attempts) =>
    `GitHub沒有回應。Habitat正在重新檢查連線（${attempt}/${attempts}）。`,
  placeTitle: "無法使用GitHub連線",
  placeText:
    "伺服器剛才使用你的憑證存取GitHub時沒有收到回應。它會自動重新檢查連線；請稍後重試。",
});
