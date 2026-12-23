import { locale } from "../../../i18n";
import { conversationGitStatusText } from "../../conversationGitStatus";

export default locale("zh-TW", conversationGitStatusText, {
  incoming: (upstream, n) => `${upstream}：有${n}個提交待拉取`,
  behind: (base, n) => `${base}：落後${n}個提交`,
  fetched: (parts) =>
    `已擷取遠端參照。${parts.length ? `${parts.join("。")}。` : "沒有可比較的資訊。"}`,
  loadingSession: "正在載入登入工作階段。",
});
