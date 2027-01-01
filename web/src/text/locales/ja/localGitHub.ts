import { locale } from "../../../i18n";
import { localGitHubText } from "../../localGitHub";

export default locale("ja", localGitHubText, {
  connect: "GitHubに接続",
  disconnected: "未接続",
  connected: (login: string) => `${login}として接続済み`,
  lead: "サーバーのghが、あなたのアカウントでGitHubにサインインします。サインイン情報はHabitatではなく、サーバー上のあなたのユーザーアカウントに保存されます。",
  risk: "このユーザーアカウントで動くエージェントは、あなたのGitHubアカウントでアクセスできるリポジトリを読み書きできます。非公開のリポジトリと組織のリポジトリも含まれます。",
  scopes:
    "GitHubは、リポジトリ、組織の読み取り、Gistの権限を求めます。1つのリポジトリだけに限定することはできません。",
  keeps: "Habitatへのサインインは変わりません。",
  proceed: "続ける",
  cancel: "キャンセル",
  close: "閉じる",
  retry: "再試行",
  loading: "GitHubとの接続を確認しています…",
  preparing: "コードを取得しています…",
  noCode:
    "コードが時間内に届きませんでした。もう一度試すか、この画面を閉じてください。",
  waiting: "GitHubでの承認を待っています…",
  checking: "GitHubに接続できたか確認しています…",
  cancelling: "接続をキャンセルしています…",
  instructions:
    "GitHubを開き、コードを入力してGitHub CLIを承認してください。組織がSSOを使っている場合は、そのページで組織のAuthorizeも選んでください。",
  open: "github.com/login/deviceを開く",
  copy: "コードをコピー",
  copied: "コードをコピーしました。",
  copyError:
    "コードをコピーできませんでした。画面のコードを選んでコピーしてください。",
  error: "GitHubの操作に失敗しました。もう一度お試しください。",
  disconnect: "接続を解除",
  disconnectTitle: "GitHubとの接続を解除しますか？",
  disconnectDetail:
    "このサーバーでGitHubからサインアウトします。GitHub側の許可とHabitatへのサインインはそのまま残ります。",
  confirm: "確認して接続を解除",
  disconnecting: "パスキーで接続の解除を確認してください。",
});
