import { locale } from "../../../i18n";
import { conversationGitStatusText } from "../../conversationGitStatus";

export default locale("zh-CN", conversationGitStatusText, {
  incoming: (upstream, n) => `${upstream}：有${n}个提交待拉取`,
  behind: (base, n) => `${base}：落后${n}个提交`,
  fetched: (parts) =>
    `已获取远程引用。${parts.length ? `${parts.join("。")}。` : "没有可用的比较信息。"}`,
  loadingSession: "正在加载登录会话。",
});
