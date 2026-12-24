import { locale } from "../../../i18n";
import { codeHostsText } from "../../codeHosts";

export default locale("ja", codeHostsText, {
  connected: "正常",
  connectedDesc: "ワークスペースでGitとghを使えます。",
  disconnected: "未接続",
  disconnectedDesc: "エージェントはGitHubにプッシュできず、ghも使えません。",
  expired: "GitHubの認証情報が無効になりました",
  expiredDesc: "ワークスペースからGitHubを使うには、接続し直してください。",
  pending: "接続中",
  pendingDesc:
    "GitHubとの接続を準備しています。完了するまでGitの操作はお待ちください。",
  partial: "接続が不完全",
  partialDesc:
    "GitHubとの接続はまだ完了していません。Gitの操作は失敗する場合があります。",
  unknown: "状態不明",
  unknownDesc: "現在、GitHubとの接続状態を確認できません。",
  checking: "確認中",
  checkingDesc:
    "サーバーがGitHubに接続状態を問い合わせています。結果はここに自動で表示されます。",
  timedOut: "GitHubとの接続確認が時間内に終わりませんでした",
  timeoutDesc: "Habitatがもう一度接続を確認します。",
  githubErrorDesc:
    "GitHubがエラーを返しました。Habitatがもう一度接続を確認します。",
  unrecognizedDesc:
    "サーバーのghの応答を解釈できなかったため、接続を確認できませんでした。ターミナルでgh auth statusを実行すると、詳しい状態がわかります。",
  unreachable: "GitHubが応答しません",
  unreachableDesc:
    "認証情報は保存されています。Habitatがもう一度接続を確認します。",
  verifying: "GitHubが認証情報を一度拒否しました",
  verifyingDesc: "Habitatがもう一度認証情報を確認します。",
  pushBroken:
    "GitHubとの接続が直るまでプッシュできません。ローカルでの作業は続けられます。",
  pushPartial:
    "GitHubとの接続が完了するまで、プッシュは失敗する場合があります。ローカルでの作業は続けられます。",
  pushWaits: "現在、プッシュできません。ローカルでの作業は続けられます。",
  giteaTrouble: (host) =>
    `${host}との接続が直るまで、プルとプッシュはできません。ローカルでの作業は続けられます。`,
  gitlabTrouble: (host) =>
    `GitLab（${host}）との接続が直るまで、プルとプッシュはできません。ローカルでの作業は続けられます。`,
  intro:
    "ワークスペースのクローン元で、エージェントのプッシュ先でもあるサービス。",
  signedInAs: (login) => `アカウント：${login}`,
  logoutKeeps:
    "ブラウザでサインアウトしても、サーバーにあるGitHubの認証情報は削除されません。",
  connect: "GitHubに接続",
  reconnect: "GitHubにもう一度サインイン",
  disconnectedNotice:
    "このサーバーでの接続を解除しました。GitHubアカウント側の許可は残っています。",
  imported: "取り込んだワークスペース",
  importedNote:
    "ワークスペースを開いたり削除したりする操作はサイドバーで行います。ここでは、各ワークスペースがどのサービスの認証情報で同期するかを確認できます。",
  noneImported:
    "これらのサービスから取り込んだワークスペースはまだありません。「新しいワークスペース」に、上のサービスのリポジトリが一覧表示されます。",
  newWorkspace: "新しいワークスペース…",
  wfTitle: "GitHub Actionsのワークフロー",
  wfExplain:
    "エージェントはワークフローを変更できません。CIの作業に必要な場合だけ許可してください。ワークフローはリポジトリのシークレットを読み取れます。",
  wfShort:
    "エージェントはGitHub Actionsのワークフローを変更でき、ワークフローはリポジトリのシークレットを読み取れます。",
  wfOff: "許可していません",
  wfOn: "許可済み",
  wfMissing: "権限がありません",
  wfUnknown: "不明",
  wfPending: "未完了",
  wfOnDesc:
    "エージェントはワークフローを変更でき、ワークフローはリポジトリのシークレットを読み取れます。",
  wfPendingDesc:
    "GitHubへのサインインが完了していません。権限は変わっていません。",
  wfMissingDesc:
    "ワークフローの変更を許可しましたが、現在の認証情報にはその権限がありません。ワークフローを変更するプッシュは失敗します。",
  wfUnknownDesc:
    "認証情報の権限を読み取れなかったため、この権限が有効かどうかは不明です。ターミナルでgh auth statusを実行すると確認できます。",
  allow: "GitHubで許可",
  allowAgain: "もう一度許可",
  keepOff: "許可しない",
  removePerm: "権限を外す",
  cancelSignIn: "キャンセル",
  retry: "再試行",
  scopeNames: {
    repo: "リポジトリ",
    "read:org": "組織（読み取り）",
    gist: "Gist",
    workflow: "ワークフローの変更",
  },
  scopesLabel: "権限：",
  scopesUnknown: "権限を読み取れませんでした。",
  saidKeptOff:
    "ワークフローの変更は許可しません。権限がないことも、今後はお知らせしません。",
  wfSaveFailed: "選択を保存できませんでした。もう一度お試しください。",
});
