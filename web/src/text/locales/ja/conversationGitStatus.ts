import { locale } from "../../../i18n";
import { conversationGitStatusText } from "../../conversationGitStatus";

export default locale("ja", conversationGitStatusText, {
  incoming: (upstream, n) => `${upstream}：未取り込みのコミット${n}件`,
  behind: (base, n) => `${base}：${n}件遅れ`,
  fetched: (parts) =>
    `リモートの情報をフェッチしました。${parts.length ? `${parts.join("。")}。` : "比較できる情報はありません。"}`,
  loadingSession: "サインインの状態を確認しています。",
});
