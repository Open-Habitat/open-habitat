import { locale } from "../../../i18n";
import { giteaText } from "../../gitea";

export default locale("ja", giteaText, {
  api: {
    ok: "トークンは有効です",
    token_rejected: "Giteaがトークンを拒否しました",
    insufficient_scope: "トークンに読み取り権限がありません",
    account_mismatch: "別のアカウントのトークンです",
    unreachable: "Giteaサーバーに接続できませんでした。",
    tls_untrusted: "サーバーの証明書を検証できませんでした",
    redirect_refused: "サーバーが別のアドレスに転送しました",
    forbidden_destination: "このアドレスには接続できません",
    not_gitea: "このアドレスではGiteaが応答しませんでした",
  },
  readOnly:
    "読み取り専用：トークンにリポジトリへの書き込み権限（write:repository）がないため、プッシュできません。この権限があるトークンに変更してください。",
  teaLogin: "teaのログイン",
  check: "確認",
  replace: "トークンを変更…",
  disconnectOpen: "接続を解除…",
  ambiguous:
    "teaの設定に、このアカウントのログインが2つあります。teaで片方を削除するまで、どちらも使いません。",
  noToken:
    "このteaのログインはアクセストークンを使っていないため、Habitatでは使いません。teaでは引き続き使えます。",
  repos: "Gitリポジトリ",
  gitPush:
    "クローン、フェッチ、プッシュにこのトークンを使います。エージェントも使えます。",
  gitFetch:
    "クローンとフェッチにこのトークンを使います。エージェントも使えます。",
  gitForeign:
    "Gitの設定に、このサーバー用の別の認証情報ヘルパーがあるため、HabitatはこのトークンをGitで使いません。",
  gitNotYet:
    "Gitはまだこのトークンを使っていません。Gitの設定が整うまで、クローンはできません。",
  repair: "Gitの設定を修正",
  pushUnknown:
    "プッシュできるか確認できませんでした。このアカウントでプッシュできるリポジトリがないか、Giteaが応答しませんでした。",
  addressHint:
    "サーバーのHTTPSアドレスを入力してください。例：https://git.example.org",
  tokenMissing: "アクセストークンを入力してください。",
  replaced: "トークンを変更しました",
  connected: "アカウントを接続しました",
  replaceTitle: "Giteaのアクセストークンを変更",
  connectTitle: "Giteaを接続",
  uncertain:
    "サーバーとの接続が切れたため、変更が保存されたか確認できません。このページで状態を読み込み直します。もう一度試す前に確認してください。",
  close: "閉じる",
  readOnlyClone: "クローンとフェッチは、このトークンでもできます。",
  canChoose:
    "Giteaのリポジトリを、新しいワークスペースとして選べるようになりました。",
  pushWorks: "同じトークンで、Gitからのプッシュもできます。",
  savedNotGit:
    "トークンは保存しましたが、Gitはまだ使っていません。Gitの設定が整うまで、リポジトリをクローンできません。",
  done: "完了",
  replaceFor: (user, server) => (
    <>
      サーバー{server}のアカウント{user}
      の新しいトークンを入力してください。Giteaが新しいトークンを受け付けない場合は、古いトークンを引き続き使います。
    </>
  ),
  address: "Giteaサーバーのアドレス",
  token: "パーソナルアクセストークン",
  tokenPlaceholder: "Giteaで作成したトークンを貼り付け",
  hideToken: "トークンを隠す",
  showToken: "トークンを表示",
  hide: "隠す",
  show: "表示",
  whereToken: (open) => `トークンの入手方法 ${open ? "−" : "+"}`,
  inGitea: "Giteaの画面：設定 → アプリケーション",
  scopes: (code) => (
    <>
      新しいアクセストークンを作成し、ユーザー情報の読み取り権限（
      {code("read:user")}）とリポジトリの書き込み権限（
      {code("write:repository")}
      ）を付けます。書き込み権限があると、自分もエージェントもGitでプッシュできます。保護されたブランチとアカウントの権限による制限は、これまでどおりGitea側で適用されます。読み取り権限（
      {code("read:repository")}
      ）だけの場合、クローンとフェッチはできますが、プッシュはできません。
    </>
  ),
  copyHere:
    "トークンをここにコピーしてください。権限の選択肢の詳細は、Giteaのバージョンによって異なります。",
  agentNote: "接続したGiteaアカウントは、エージェントも使えます。",
  connect: "接続",
  cancel: "キャンセル",
  checking: "確認しています…",
  replaceToken: "トークンを変更",
  connectAccount: "アカウントを接続",
  disconnectTitle: "Giteaアカウントの接続を解除",
  disconnectEffect:
    "このサーバーにあるあなたのteaの設定から、トークンを削除します。クローンしたワークスペースは残りますが、フェッチにこのトークンは使われなくなります。Gitea側のトークンは無効になりません。不要になった場合は、Giteaの設定で削除してください。すでにトークンを取得したエージェントは、Giteaで削除するまでそのトークンを使えます。",
  disconnect: "接続を解除",
});
