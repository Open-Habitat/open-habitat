import { locale } from "../../../i18n";
import { newWorkspacePageText } from "../../newWorkspacePage";

const failures = {
  start: "クローンを開始できませんでした",
  retry: "やり直しに失敗しました",
  cancel: "キャンセルできませんでした",
  dismiss: "お知らせを閉じることができませんでした",
  remove: "削除できませんでした",
};

export default locale("ja", newWorkspacePageText, {
  partial:
    "途中のディレクトリの一部を削除できませんでした。もう一度お試しください。",
  refusals: {
    busy: "別のクローンをすでに実行中です。終わるまでお待ちください。",
    conflict:
      "クローン先のディレクトリがすでに存在します。ワークスペースの一覧を確認してください。",
    empty: "リポジトリが空のため、まだワークスペースとしてクローンできません。",
    gitea:
      "現在、Gitea接続を利用できません。「設定 › コードホスト」で確認してください。",
    gitlab:
      "現在、GitLab接続を利用できません。トークンの有効期限が切れたか、Gitの設定が終わっていない可能性があります。「設定 › コードホスト」で確認してください。",
    rewritten:
      "自分のGitの設定（url.insteadOf）がこのリポジトリのアドレスを別の場所に置き換えるため、クローンを開始しませんでした。このサーバーのアドレスの置き換えを解除してから、もう一度お試しください。",
    auth: "GitHubの認証情報を利用できません。「設定 › コードホスト」でGitHubを接続してください。",
    login: "もう一度サインインしてから、やり直してください。",
  },
  failed: (action) =>
    `${failures[action]}。やり直す前に、上の状況を確認してください。`,
  giteaFailure: {
    token_rejected: "Giteaがトークンを拒否しました",
    insufficient_scope: "トークンにリポジトリの読み取り権限がありません",
    unreachable: "サーバーが応答しません",
    tls_untrusted: "サーバーの証明書を検証できませんでした",
    redirect_refused: "サーバーが別のアドレスにリダイレクトしました",
    forbidden_destination: "このアドレスには接続できません",
    not_gitea: "サーバーの応答が想定と異なります",
    native_unavailable: "teaの設定を読み込めませんでした",
    account_mismatch: "トークンが別のGiteaアカウントのものになっています",
  },
  gitlabFailure: {
    token_rejected: "GitLabがトークンを拒否しました",
    token_expired:
      "トークンの有効期限が切れているため、プロジェクトを表示できません",
    insufficient_scope: "トークンにread_apiがありません",
    unreachable: "サーバーが応答しません",
    tls_untrusted: "サーバーの証明書を検証できませんでした",
    redirect_refused: "サーバーが別のアドレスにリダイレクトしました",
    forbidden_destination: "このアドレスには接続できません",
    not_gitlab: "サーバーの応答が想定と異なります",
    native_unavailable: "glabの設定を読み込めませんでした",
    account_mismatch: "トークンが別のGitLabアカウントのものになっています",
  },
  incomplete: {
    limit: "リポジトリの数が、一度に読み込める数を超えています",
    interrupted: "読み込みが中断されました",
    inconsistent: "読み込み中に一覧が変わりました",
  },
  lookupAuth:
    "GitHub接続が使えるようになるまで、リポジトリの検索もクローンもできません。",
  asWorkspace: "ワークスペース",
  cannotStart: "現在、クローンを開始できません。",
  localGitHubFailure: "GitHubの操作に失敗しました。",
  oneAtATime: (name) =>
    `${name}をクローン中です。クローンは一度に1つだけ実行できます。`,
  gitlabExpired:
    "GitLabのトークンの有効期限が切れています。クローンの前に「コードホスト」で新しいものに変更してください。",
  checkConnection: "接続を確認",
  codeHosts: "コードホスト",
  giteaFailed:
    "現在、Giteaのリポジトリを取得できません。ほかのリポジトリは表示されています。",
  giteaSourceFailed: (host, user, why) =>
    `Gitea ${host}（${user}）のリポジトリを取得できませんでした：${why ?? "原因不明"}。`,
  giteaIncomplete: (host, user, why) =>
    `Gitea ${host}（${user}）の一覧は完全ではありません：${why ?? "一部のリポジトリを読み込めませんでした"}。`,
  gitlabFailed:
    "現在、GitLabのプロジェクトを取得できません。ほかのリポジトリは表示されています。",
  gitlabSourceFailed: (host, why) =>
    `GitLab ${host}：${why ?? "プロジェクトを取得できませんでした"}。接続を確認してください：`,
  gitlabElsewhere: (host, count, origin) =>
    `GitLab ${host}：${count}個のプロジェクトを除外しました。サーバーがそのアドレスとして${origin ?? "別のアドレス"}を示しており、Habitatはそこにトークンを送信しないためです。GitLabの管理者がexternal_urlを修正する必要があります。`,
  gitlabIncomplete: (host, why) =>
    `GitLab ${host}の一覧は完全ではありません：${why ?? "一部のプロジェクトを読み込めませんでした"}。`,
  title: "新しいワークスペース",
  intro: (sources, src) => (
    <>
      {sources === "all"
        ? "GitHub、Gitea、GitLabのリポジトリをクローンする"
        : sources === "gitlab"
          ? "GitHubまたはGitLabのリポジトリをクローンする"
          : sources === "gitea"
            ? "GitHubまたはGiteaのリポジトリをクローンする"
            : "GitHubのリポジトリをクローンする"}
      か、ホームディレクトリの{src}フォルダに空のディレクトリを作成します。
    </>
  ),
  clones: "クローン",
  clonesFailed:
    "現在、クローンの状態を取得できません。表示中の内容は古い可能性があります。",
  source: "ワークスペースの作成元",
  cloneRepo: "リポジトリをクローン",
  cloneGitHub: "GitHubからクローン",
  newDirectory: "新しいディレクトリ",
  details: "リポジトリの詳細",
  gitlabLoading: "GitLabからプロジェクトを取得しています…",
  gitlabMissing: "このGitLab接続のプロジェクトの中に見つかりませんでした。",
  giteaLoading: "Giteaからリポジトリを取得しています…",
  giteaMissing: "このGitea接続のリポジトリの中に見つかりませんでした。",
  searching: (name) => `${name}を検索しています…`,
  notFound: (name) =>
    `リポジトリ${name}が存在しないか、アクセス権がありません。`,
  needsGitHub: (fix) =>
    `クローンにはGitHub接続が必要です。お知らせの「${fix}」を使ってください。`,
  unreachable:
    "GitHubに接続できませんでした。しばらくしてからもう一度お試しください。",
  invalidName:
    "名前を確認してください。使えるのは小文字の英字、数字と . _ - です",
  workspacesUnknown:
    "ワークスペースを確認できませんでした。画面を更新してください。",
  createUncertain:
    "作成できたか確認できませんでした。やり直す前に、ワークスペースの一覧を確認してください。",
  name: "名前",
  namePlaceholder: "my-project",
  nameSlot: "名前",
  createHint: (path) => <>{path}を作成し、Gitリポジトリとして初期化します。</>,
  creating: "作成しています…",
  create: "ワークスペースを作成",
});
