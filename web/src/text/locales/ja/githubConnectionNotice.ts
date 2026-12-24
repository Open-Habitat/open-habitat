import { locale } from "../../../i18n";
import { githubConnectionNoticeText } from "../../githubConnectionNotice";

export default locale("ja", githubConnectionNoticeText, {
  reconnected: (login) =>
    `${login ? `${login}としてGitHubに接続しました。` : "GitHubに接続しました。"}エージェントにもう一度試すよう頼んでください。`,
  returned: "GitHubとの接続が戻りました。",
  verifying: "GitHubが認可を一度拒否しました。Habitatがもう一度確認します。",
  retrying: (attempt, attempts) =>
    `GitHubが応答しませんでした。Habitatが接続をもう一度確認しています（${attempt}/${attempts}）。`,
  placeTitle: "GitHub接続を使えませんでした",
  placeText:
    "サーバーは今、あなたの認証情報でGitHubから応答を得られませんでした。接続は自動でもう一度確認されます。しばらくしてからもう一度お試しください。",
});
