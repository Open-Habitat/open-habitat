import { locale } from "../../../i18n";
import { gitlabText } from "../../gitlab";

export default locale("ja", gitlabText, {
  api: {
    ok: "トークンは有効です",
    token_rejected: "GitLabがトークンを拒否しました",
    token_expired: "トークンの有効期限が切れています",
    insufficient_scope: "トークンにread_apiがありません",
    account_mismatch: "別のアカウントのトークンです",
    unreachable: "GitLabサーバーに接続できませんでした。",
    tls_untrusted: "サーバーの証明書を検証できませんでした",
    redirect_refused: "サーバーが別のアドレスに転送しました",
    forbidden_destination: "このアドレスには接続できません",
    not_gitlab: "このアドレスではGitLabが応答しませんでした",
  },
  push: {
    yes: "クローン、プル、プッシュにこのトークンを使います。エージェントも使えます。",
    no: "クローンとプルにこのトークンを使います。トークンにwrite_repositoryがないため、プッシュはできません。",
    unknown:
      "クローンとプルにこのトークンを使います。このトークンでプッシュできるかどうかは、GitLabからはわかりません。最初のプッシュで判明します。",
  },
  pushDone: {
    yes: "できます",
    no: "できません：トークンにwrite_repositoryがありません",
    unknown: "不明：最初のプッシュで判明します",
  },
  glabLogin: "glabのログイン",
  check: "確認",
  replace: "トークンを変更…",
  disconnectOpen: "接続を解除…",
  ambiguous:
    "glabの設定に、このサーバーの項目が2つあります。片方を削除するまで、どちらも使いません。",
  keyring:
    "glabはこのサーバーのトークンをOSのキーリングに保存しています。Habitatはキーリングを読み取りません。glabでは引き続き使えます。",
  oauth:
    "このglabのログインはブラウザ（OAuth）で行われたため、Habitatでは使いません。glabでは引き続き使えます。",
  insecure:
    "glabが、このサーバーの証明書の検証を省略するか、プロキシを使うように設定されているため、Habitatではこのログインを使いません。",
  unsupported:
    "Habitatでは、このglabのログインを使えません。glabでは引き続き使えます。",
  repos: "Gitリポジトリ",
  lapsed:
    "GitLabがこのトークンを受け付けなくなったため、トークンを変更するまでプルとプッシュはできません。サーバー上のファイルでの作業は続けられます。",
  gitForeign:
    "Gitの設定に、このサーバー用の別の認証情報ヘルパーがあるため、HabitatはこのトークンをGitで使いません。",
  gitNotYet:
    "Gitはまだこのトークンを使っていません。Gitの設定が整うまで、クローンはできません。",
  repair: "Gitの設定を修正",
  broken: "使えません",
  pushWorks: "プッシュ可能",
  readOnly: "読み取り専用",
  pushUnknown: "プッシュ可否は不明",
  accessToken: "アクセストークン",
  reading: "GitLabから読み込んでいます…",
  rejected: "GitLabはこのトークンを受け付けなくなりました。",
  noDetails: "現在、トークンの詳細を取得できません。",
  noScopes: "このトークンの権限と有効期限は、GitLabからはわかりません。",
  fine: "きめ細かい権限のトークン",
  noRights: "権限なし",
  expiredOn: (date) => `${date}に期限切れ`,
  validUntil: (date) => `${date}まで有効`,
  noExpiry: "有効期限なし",
  renewBefore: (date) =>
    `クローンを引き続き使えるように、${date}より前にGitLabで新しいトークンを作成し、ここで変更してください。`,
  apiNote:
    "トークンにapiスコープがあります。エージェントはglabを使って、GitLabのマージリクエスト、イシュー、設定の変更もあなたの名前で行えます。",
  expired: "期限切れ",
  expiresIn: (days) => `あと${days}日で期限切れ`,
  valid: "有効",
  addressHint:
    "GitLabのHTTPSアドレスを入力してください。例：https://gitlab.com、https://gitlab.example.com",
  taken: (server, user) =>
    `サーバー${server}には、すでにアカウント${user}が接続されています。glabが保存できるアカウントは、サーバーごとに1つです。先にそのトークンを変更するか、接続を解除してください。`,
  tokenMissing: "アクセストークンを入力してください。",
  replaced: "トークンを変更しました",
  connected: "アカウントを接続しました",
  replaceTitle: "GitLabのアクセストークンを変更",
  connectTitle: "GitLabを接続",
  uncertain:
    "サーバーとの接続が切れたため、変更が保存されたか確認できません。このページで状態を読み込み直します。もう一度試す前に確認してください。",
  close: "閉じる",
  token: "トークン",
  validUntilCap: (date) => `${date}まで有効`,
  noExpiryCap: "有効期限なし",
  noValidity: "GitLabから有効期限の情報を得られませんでした",
  cannotPush:
    "クローンと変更のフェッチはできますが、エージェントはプッシュできません。プッシュするには、read_apiとwrite_repositoryのスコープでトークンを作成し、変更してください。",
  apiDone:
    "トークンにapiスコープがあります。使えますが、自分がGitLabで変更できるものは、エージェントもすべて変更できるようになります。クローンとプッシュだけなら、権限を絞ったトークンで足ります。",
  projectsListed:
    "GitLabのプロジェクトが、「新しいワークスペース」ページの一覧に表示されるようになりました。",
  savedNotGit:
    "トークンは保存しましたが、Gitはまだ使っていません。Gitの設定が整うまで、プロジェクトをクローンできません。",
  newWorkspace: "新しいワークスペース…",
  done: "完了",
  createToken: "GitLabでトークンを作成",
  addressFirst:
    "先にアドレスを入力すると、リンクからそのGitLabのトークンのページを開けます。",
  replaceFor: (user, server) => (
    <>
      サーバー{server}のアカウント{user}
      の新しいトークンを入力してください。GitLabが新しいトークンを受け付けない場合は、古いトークンを引き続き使います。
    </>
  ),
  address: "GitLabサーバーのアドレス",
  personalToken: "パーソナルアクセストークン",
  hideToken: "トークンを隠す",
  showToken: "トークンを表示",
  hide: "隠す",
  show: "表示",
  whereToken: (open) => `トークンの入手方法 ${open ? "−" : "+"}`,
  inGitLab: "GitLabの画面：Edit profile → Access tokens",
  prefilled: (code) => (
    <>
      リンクを開くと、名前のOpen Habitatと、スコープの{code("read_api")}と
      {code("write_repository")}
      が入力済みになっています。有効期限を選び（GitLabでは通常、最長1年）、トークンを作成してください。
    </>
  ),
  scopesExplained: (code) => (
    <>
      {code("read_api")}は自分のプロジェクトの表示に、
      {code("write_repository")}はクローンとプッシュに必要です。{code("api")}
      も使えますが、自分がGitLabで変更できるものは、エージェントもすべて変更できるようになります。
    </>
  ),
  groupTokens:
    "グループまたはプロジェクトのトークンと、きめ細かい権限のトークンも、同じ欄に入力できます。",
  agentNote: "接続したGitLabアカウントは、エージェントも使えます。",
  connect: "接続",
  cancel: "キャンセル",
  checking: "確認しています…",
  replaceToken: "トークンを変更",
  connectAccount: "アカウントを接続",
  disconnectTitle: "GitLabアカウントの接続を解除",
  disconnectEffect:
    "このサーバーにあるあなたのglabの設定から、トークンを削除します。クローンしたワークスペースは残りますが、プルとプッシュにこのトークンは使われなくなります。GitLab側のトークンは無効になりません。不要になった場合は、GitLabのAccess tokensのページで取り消してください。すでにトークンを取得したエージェントは、取り消すまでそのトークンを使えます。",
  disconnect: "接続を解除",
  e_forbidden:
    "このアドレスには接続できません。GitLabサーバー自体のアドレスを入力してください。",
  e_unreachable:
    "サーバーが応答しません。アドレスを確認してください。GitLabが会社の内部ネットワークにある場合は、このサーバーの管理者がそこへの接続を許可する必要があります。",
  e_tls:
    "サーバーの証明書を検証できませんでした。Habitatは検証を省略しません。GitLabが会社独自の認証局を使っている場合は、このサーバーの管理者が信頼済みの認証局に追加できます。",
  e_redirect:
    "サーバーが別のアドレスに転送しました。GitLabの転送後のアドレスを入力してください。",
  e_notGitlab:
    "このアドレスではGitLabが応答しませんでした。ブラウザでGitLabを開くときと同じアドレスを入力してください。例：https://gitlab.example.com",
  e_token:
    "トークンが正しくありません。GitLabで作成したトークンをそのまま貼り付けてください。",
  e_rejected:
    "GitLabがトークンを拒否しました。取り消されたか、一部しかコピーされていない可能性があります。",
  e_expired:
    "トークンの有効期限が切れています。GitLabで新しいトークンを作成し、ここに貼り付けてください。",
  e_scope:
    "トークンにread_apiスコープがないため、Habitatからプロジェクトが見えません。read_apiとwrite_repositoryのスコープでトークンを作成してください。",
  e_account: "この接続とは別のGitLabアカウントのトークンです。",
  e_exists:
    "このサーバーにはすでにアカウントが接続されているか、同じトークンがすでに使われています。glabが保存できるアカウントは、サーバーごとに1つです。先にそのトークンを変更するか、接続を解除してください。",
  e_insecure:
    "glabの設定に、Habitatが使わないこのサーバー用の設定があります（証明書の検証の省略やプロキシなど）。glabの設定から削除して、もう一度お試しください。",
  e_ambiguous:
    "glabの設定に、このサーバーの項目が2つあります。片方を削除して、もう一度お試しください。",
  e_busyGlab:
    "現在、glabが設定を変更しています。少し待ってから、もう一度お試しください。",
  e_write: "glabの設定を保存できませんでした。何も変更していません。",
  e_changed: "接続の内容が変わりました。ページを更新します。",
  e_unavailable: "このサーバーではGitLabを利用できません。",
  e_refused: "リクエストは受け付けられませんでした。何も変更していません。",
  e_cloning:
    "この接続を使ったクローンが実行中です。停止するか、終わるのを待ってから、もう一度お試しください。",
  e_foreign:
    "Gitの設定に、このサーバー用の別の認証情報ヘルパーがすでにあります。Habitatはそれを上書きしません。",
  e_busy: "別の変更を処理中です。少し待ってから、もう一度お試しください。",
  e_glabOnly: "このglabのログインは、ここからは変更できません。",
  e_checkUnread: "GitLabの接続を確認した結果を取得できませんでした。",
  e_noReply:
    "応答がありませんでした。ページを更新します。もう一度試す前に状態を確認してください。",
  e_noDisconnectReply:
    "接続を解除できたか確認できませんでした。ページを更新します。もう一度試す前に状態を確認してください。",
  disconnected: (host) =>
    `GitLab ${host}の接続を解除しました。クローンしたワークスペースは残っています。必要に応じて、GitLabでもトークンを取り消してください。`,
});
