import { locale } from "../../../i18n";
import { workspaceGitText } from "../../workspaceGit";

export default locale("ja", workspaceGitText, {
  unreadable: "Gitの状態を読み取れませんでした。",
  tooLarge: "Gitの応答が読み取りの上限を超えました。",
  unconfirmed: "Gitの状態を確認できませんでした。",
  fetch: {
    remote_ssh_unavailable:
      "フェッチできませんでした。リモートはSSHを使いますが、接続に必要なSSHエージェントもキーもサーバーにありません。ターミナルでフェッチするか、リモートをHTTPSのアドレスに変更してください。",
    remote_auth_unavailable:
      "フェッチできませんでした。リモートがサインインを求めましたが、サーバーにGitの認証情報が見つかりませんでした。",
    remote_unreachable:
      "フェッチできませんでした。リモートに接続できませんでした。",
    remote_rewritten:
      "フェッチは実行していません。Gitの設定（url.insteadOfまたはpushInsteadOf）によってGiteaリモートのアドレスが別の場所に変わるか、リモートに複数のアドレスがあります。ターミナルで設定を確認してください。",
    remote_not_found:
      "フェッチできませんでした。リモートが見つからないか、アクセス権がありません。",
    fetch_timeout:
      "45秒を超えたため、フェッチを中止しました。ターミナルでフェッチしてください。",
    no_remote: "このワークスペースには、フェッチ元のリモートがありません。",
    fetch_in_progress: "すでにフェッチを実行中です。",
    workspace_changed:
      "ワークスペースが変更されました。状態を読み込み直してください。",
    fetch_failed:
      "フェッチできませんでした。Gitからは、表示できる理由が返されませんでした。",
  },
  refused: "サーバーがフェッチを受け付けませんでした。",
  login: "サインインの有効期限が切れました。もう一度サインインしてください。",
  uncertain: "フェッチできたか確認できません。状態を読み込み直してください。",
});
