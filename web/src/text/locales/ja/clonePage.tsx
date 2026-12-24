import { locale } from "../../../i18n";
import { clonePageText } from "../../clonePage";

export default locale("ja", clonePageText, {
  private: "非公開",
  archived: "アーカイブ済み",
  empty: "空",
  sizeUnknown: "サイズ不明",
  large: "大容量",
  hiddenByTime: (n) => `選んだ期間に更新がないもの：${n}個`,
  searchLabel: "リポジトリを検索",
  searchPlaceholder: "名前で検索、または所有者/リポジトリを入力",
  updated: "更新時期",
  loading: "GitHubからリポジトリを取得しています…",
  listFailed:
    "GitHubからリポジトリの一覧を取得できませんでした。リポジトリ名を「所有者/リポジトリ」の形式で入力することはできます。",
  lookupLabel: "GitHubでの検索",
  fromGitHub: "GitHubから",
  selected: "✓ 選択済み",
  unchecked: "未確認",
  searching: "GitHubを検索しています…",
  notFound: "リポジトリが存在しないか、アクセス権がありません。",
  lookupFailed: "GitHubからリポジトリを読み込めませんでした。",
  results: "検索結果",
  noHits: (query, hidden) => (
    <>
      {hidden ? "選んだ期間には、" : ""}
      {query}に一致するものはありません。
      {hidden ? `それより古い${hidden}件は表示していません。` : ""}
      「所有者/リポジトリ」の形式で入力すると、GitHubで検索します。
    </>
  ),
  recent: "最近更新されたもの",
  kinds: {
    Omat: "自分",
    Organisaatio: "組織",
    Ryhmä: "グループ",
    Aliryhmä: "サブグループ",
    Yhteistyö: "共同作業",
  },
  showLess: "表示を減らす",
  showAll: (n) => `${n}個すべて表示`,
  truncated:
    "一覧に表示できるのは1,000個までです。ほかのリポジトリは「所有者/リポジトリ」の形式で入力してください。",
  cloning: "クローンの方法",
  full: "すべての履歴",
  fullAbout: (size) => `約${size}。`,
  fullText: "ファイルのすべてのバージョンを最初にディスクに保存します。",
  blobless: "軽量クローン",
  bloblessText: (filter, log, blame) => (
    <>
      コミットはすべて取得しますが、ファイルの古いバージョンは必要になったときだけGitHubから取得します（
      {filter}）。速く、容量も小さくなります。{log}と{blame}には接続が必要です。
    </>
  ),
  push: {
    yes: "できます",
    no: "できません：トークンにwrite_repositoryがありません",
    unknown: "不明",
    expired: "できません：トークンの有効期限が切れています",
  },
  details: "リポジトリの詳細",
  choose: "リポジトリを選ぶと、クローンの前に詳細を確認できます。",
  allRepos: "すべてのリポジトリ",
  source: "取得元",
  group: "グループ",
  visibility: "公開範囲",
  internal: "内部：サーバーにサインインしている全員",
  public: "公開",
  state: "状態",
  archivedIn: (gitlab) =>
    `アーカイブ済み：${gitlab ? "GitLab" : "Gitea"}で読み取り専用`,
  defaultBranch: "既定のブランチ",
  noBranch: "ブランチなし",
  lastActivity: "最後のアクティビティ",
  lastPush: "最後のプッシュ",
  size: "サイズ",
  unknown: "不明",
  gitlabSizeRole: "GitLabがサイズを知らせるのは、Reporter以上のロールだけです",
  gitlabSize: "GitLabが示すサイズ",
  giteaSize: "Giteaが示すサイズ",
  githubSize: "GitHubによる圧縮済み履歴の推定サイズ",
  pushLabel: "プッシュ",
  target: "クローン先",
  free: "空き容量",
  sharedDisk: "サーバーの共用ディスク",
  ofQuota: (size) => `割り当て${size}のうち`,
  alreadyWorkspace: (path) => (
    <>このリポジトリは、すでにワークスペース{path}になっています。</>
  ),
  openWorkspace: "ワークスペースを開く",
  takenUnknown: (path) => (
    <>
      ディレクトリ{path}
      はすでに存在しますが、originの設定からは、このリポジトリかどうかを判断できません（SSHアドレスの場合など）。そこにはクローンしません。ワークスペースの一覧から開くか、先に名前を変更するか削除してください。
    </>
  ),
  taken: (path) => (
    <>
      ディレクトリ{path}
      はすでに存在するため、このリポジトリをそこにクローンできません。先に現在のワークスペースの名前を変更するか、削除してください。
    </>
  ),
  jobShown:
    "このリポジトリのクローンの状況は、ページの上部に表示されています。",
  bigTitle: "大きなリポジトリです。",
  big: (size, percent) =>
    `すべての履歴をクローンすると約${size}${percent === undefined ? "" : `（空き容量の${percent}%）`}を使い、接続によっては取得に数十分かかることがあります。`,
  clone: "ワークスペースとしてクローン",
  viaGitLab:
    "このGitLab接続のトークンでクローンします。ページを離れても、クローンはサーバーで続きます。",
  viaGitea:
    "このGitea接続のトークンでクローンします。ページを離れても、クローンはサーバーで続きます。",
  viaGitHub:
    "自分のGitHubの認証情報でクローンします。ページを離れても、クローンはサーバーで続きます。",
  reasons: {
    native_failure:
      "Gitがクローンを中断しました。サーバーが接続を切ったなどの原因が考えられます。",
    auth_refused:
      "サーバーがGitのサインインを受け付けませんでした。トークンの有効期限が切れたか取り消された可能性、またはグループが有効なSSOセッションを必要としている可能性があります。ブラウザでグループのシングルサインオンにサインインしてから、もう一度お試しください。",
    deadline_exceeded: "クローンが45分以内に終わりませんでした。",
    verification_failed:
      "Gitの処理は終わりましたが、クローンを検証できませんでした（リポジトリが空の場合など）。",
    destination_exists:
      "クローンの途中で、クローン先に同じ名前のディレクトリが作られました。",
    source_unavailable: "GitHubからリポジトリを読み込めませんでした。",
    daemon_stopping: "クローンの途中でサーバーが停止しました。",
    cancelled: "クローンをキャンセルしました。",
  },
  progressOf: (name) => `${name}のクローンの進行状況`,
  continuesOnServer:
    "ページを離れてもブラウザを閉じても、クローンはサーバーで続きます。",
  cancelQuestion: (received) =>
    `クローンをキャンセルしますか？${received ? `受信済みの${received}は削除され` : "まだ何も受信しておらず"}、途中のデータはディスクに残りません。`,
  continueClone: "クローンを続ける",
  cancel: "クローンをキャンセル",
  done: (dest) => <>完了しました。リポジトリを{dest}にクローンしました。</>,
  close: "閉じる",
  waitingList: "ワークスペースの一覧を待っています…",
  cancelled: "クローンをキャンセルしました",
  failed: "クローンできませんでした",
  failureDetail: (reason, directory) =>
    reason ? `${reason}${directory}` : directory,
  kept: (dest) => `ディレクトリ${dest}がディスクに残っています。`,
  removed:
    "途中のディレクトリは削除したため、ディスクには何も残っていません。やり直すと最初から始まります。",
  dismiss: "お知らせを閉じる",
  retry: "再試行",
  queued: "順番待ちです。前のクローンが終わると始まります。",
  notStarted: "クローンを開始できませんでした",
  nothingWritten: "ディスクには何も書き込んでいません。",
  unqueue: "順番待ちから外す",
  interrupted: "クローンが中断されました",
  interruptedText: (dest, git, size) => (
    <>
      ディレクトリ{dest}に、コミットもファイルも含まない途中の{git}（{size}
      ）があります。クローンの途中でサーバーが再起動したなどの原因が考えられます。Gitは中断したクローンを再開できないため、やり直すと最初から始まります。
    </>
  ),
  newAttempt: "やり直す方法",
  removePartial: (size) => `途中のクローンを削除（${size}）`,
  restart: "最初からやり直す",
  cloneOf: (name) => `${name}のクローン`,
  modeBlobless: "軽量クローン",
  modeFull: "すべての履歴",
  modePartial: "途中",
  railLabel: (items) => `クローン：${items}`,
  routeQueued: "順番待ち",
  routePresent: "取得済み",
  routeDone: "完了",
  routeFailed: "失敗",
  onboardingLabel: "リポジトリの取得",
  fetchOf: (name) => `リポジトリ${name}の取得`,
  problemsTitle: (n) =>
    n === 1
      ? "リポジトリを取得できませんでした"
      : `${n}個のリポジトリを取得できませんでした`,
  fetchInterrupted:
    "取得が中断され、途中のディレクトリがディスクに残っています。あとでクローンのページで続けるか、削除してください。",
  fetchFailed: "取得できませんでした。",
  leftNothing: "ディスクには何も残っていません。",
  leftDirectory:
    "ディレクトリがディスクに残っています。あとでクローンのページで確認してください。",
  othersBackground:
    "ほかのリポジトリはバックグラウンドで取得しています。取得が終わったものは、ワークスペースとして表示されます。",
});
