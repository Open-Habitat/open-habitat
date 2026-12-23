import { locale } from "../../../i18n";
import { githubConnectionNoticeText } from "../../githubConnectionNotice";

export default locale("zh-TW", githubConnectionNoticeText, {
  reconnected: (login) =>
    `已連接GitHub${login ? `，帳號為${login}` : ""}。請代理再試一次。`,
  returned: "GitHub連線已恢復。",
  verifying: "GitHub曾拒絕你的授權一次。Habitat會重新檢查。",
  retrying: (attempt, attempts) =>
    `GitHub沒有回應。Habitat正在重新檢查連線（${attempt}/${attempts}）。`,
  placeTitle: "無法使用GitHub連線",
  placeText:
    "伺服器剛才使用你的憑證連線到GitHub，但沒有收到回應。伺服器會自動重新檢查連線；請稍後再試。",
});
