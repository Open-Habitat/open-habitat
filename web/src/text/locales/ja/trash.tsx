import { locale } from "../../../i18n";
import { trashText } from "../../trash";

export default locale("ja", trashText, {
  unknownChecks: {
    processes: "プロセスを確認できませんでした。",
    taskfleet: "Taskfleetの実行を読み取れませんでした。",
    worktrees: "Gitのワークツリーの一覧を読み取れませんでした。",
    mounts: "マウントを確認できませんでした。",
    trash: "ゴミ箱を確認できませんでした。",
    workspaces: "ほかのワークスペースの数を確認できませんでした。",
  },
  unknownHow:
    "安全のため、確認できないものがある間は削除できません。しばらくしてからもう一度確認してください。",
  lastWorkspace: "唯一のワークスペースのため、ゴミ箱に移動できません。",
  lastWorkspaceHow:
    "このワークスペースを削除するには、先に別のワークスペースを追加してください。",
  thisWorkspace: "このワークスペース",
  thisWorktree: "このワークツリー",
  question: (place) =>
    `${place}の会話で、エージェントが質問への回答を待っています。`,
  questionHow: "質問に回答するか、会話でターンを停止してください。",
  processes: (place) =>
    `${place}の会話で、エージェントが起動したバックグラウンドプロセスが実行中です。`,
  processesHow:
    "終了するまで待つか、会話のプロセスの一覧から停止してください。",
  piUnknown: (place) =>
    `${place}の会話で、エージェントの状態を確認できませんでした。`,
  piUnknownHow: "しばらくしてからもう一度確認するか、会話を停止してください。",
  working: (place) => `${place}の会話で、エージェントが作業中です。`,
  workingHow: "ターンが終わるまで待つか、会話で停止してください。",
  fileOperation: "ファイルを処理しています。",
  fileOperationHow: "処理が終わるまでお待ちください。",
  terminal: "このワークスペースでターミナルが開いています。",
  terminalHow:
    "ターミナルと、そこで実行中のコマンドを終了してから、もう一度確認してください。",
  editor: "このワークスペースでエディターが開いています。",
  editorHow:
    "先にファイルを保存してください。エディターを停止すると、自分のすべてのワークスペースでエディターが閉じます。そのあと、もう一度確認してください。",
  processBefore: "プロセス",
  processAfter: "が、ワークスペースのディレクトリの中で動作しています。",
  processHow:
    "プロセスを終了するか、プロセスの作業場所を別のディレクトリに移してください。",
  runBefore: "Taskfleetの実行",
  runAfter: "が、リポジトリを使っています。",
  runHow: "実行が終わるまで待つか、次のコマンドでキャンセルしてください：",
  linkedBefore: "リポジトリにリンクされたワークツリーがあります：",
  linkedHow:
    "そのままでは元のリポジトリを失ったまま残るため、先に、ワークスペースの「ワークツリー」の一覧か次のコマンドで削除してください：",
  lockedBefore: "リポジトリにロックされたワークツリーがあります：",
  lockedHow: "先にロックを解除して削除してください：",
  isLinked:
    "このワークスペースは、別のリポジトリにリンクされたワークツリーです。",
  isLinkedHow: "git worktree removeか、作成に使ったツールで削除してください。",
  containsBefore:
    "ディレクトリの中に、別のリポジトリのワークツリーがあります：",
  containsHow:
    "先に、メインのクローンからgit worktree removeで削除してください。",
  mountBefore: "ディレクトリの下にマウントがあります：",
  mountHow: "先にマウントを解除してください。",
  differentFs: "ゴミ箱が、~/srcとは別のディスクにあります。",
  differentFsHow:
    "ワークスペースを別のディスクにコピーすることはありません。インストール環境の修正が必要です。",
  processUnknownBefore: "プロセス",
  processUnknownAfter: "を確認できませんでした。",
  checkFailed: "確認できませんでした。",
  refusals: {
    workspace_busy:
      "ワークスペースの別の変更が進行中です。しばらくしてからもう一度お試しください。",
    workspace_changed:
      "確認のあとにワークスペースが変更されました。もう一度確認してください。",
    workspace_missing: "ワークスペースが見つからなくなりました。",
    workspace_uncertain:
      "ワークスペースの状態を確認できませんでした。何も移動していません。",
    workspace_not_clean:
      "ワークスペースに変更があるため、削除しませんでした。もう一度確認してください。",
    workspace_exists:
      "元の名前はすでに使われています。先に、同じ名前の項目の名前を変更するか、その項目を削除してください。復元のときに名前は変更しません。",
    workspace_partial:
      "移動できたか確認できませんでした。元の場所とゴミ箱を確認してください。",
    trash_parent_missing:
      "復元先のフォルダがありません。復元する前に、元のフォルダをもう一度作成してください。",
    trash_destination_unavailable:
      "復元先のフォルダを安全に開けませんでした。パスと権限を確認してください。",
    trash_unavailable: "ゴミ箱を使えませんでした。何も移動していません。",
    quota_full:
      "自分のストレージがいっぱいのため、ワークスペースを削除できませんでした。移動も削除もしていません。ゴミ箱に移動してからゴミ箱で削除するか、先に「設定 › ストレージ」でゴミ箱を空にしてください。",
    storage_full:
      "サーバーのディスクがいっぱいのため、ワークスペースを削除できませんでした。移動も削除もしていません。ゴミ箱に移動してからゴミ箱で削除するか、先に「設定 › ストレージ」でゴミ箱を空にしてください。",
    trash_entry_missing: "この項目は、もうゴミ箱にありません。",
    trash_changed:
      "その間にゴミ箱の内容が変わりました。何も削除していません。一覧を見て、もう一度確認してください。",
    identity_lost:
      "サインインの有効期限が切れました。もう一度サインインしてください。",
    invalid_reply: "サーバーの応答を確認できませんでした。",
    unavailable:
      "サーバーが応答しませんでした。しばらくしてからもう一度お試しください。",
  },
  gitPartial: "Gitの状態を一部読み取れませんでした。",
  noRemote:
    "フェッチ済みのリモートがありません。Gitの履歴はすべてここにしかありません。",
  changed: (n) => `変更されたファイル${n}個、未コミット`,
  untracked: (n) => `新しいファイル${n}個、Gitで未追跡`,
  unpushed: (n) => `リモートにないコミット${n}件`,
  stash: (n) => `stashのエントリ${n}件`,
  nested: (n) => `中にある別のリポジトリ${n}個、リモートは未確認`,
  chipNoRemote: "リモートなし",
  chipUnpushed: (n) => `ここだけのコミット${n}件`,
  chipChanges: (n) => `変更${n}件`,
  chipGitUnknown: "Gitの状態は不明",
  chipAllRemote: "すべてリモートにあり",
  conversationsKept: (n) => `会話${n}件は、エージェントの履歴に残ります。`,
  today: (time) => `今日${time}`,
  onDay: (day, time) => `${day} ${time}`,

  trashPlace: "設定 › ストレージ",
  copyCommand: "コマンドをコピー",
  copied: "コピーしました",
  openNamed: (title) => `「${title}」を開く`,
  openConversation: "会話を開く",
  labelBlocked: (name) => `現在、ワークスペース「${name}」は削除できません`,
  labelPermanent: (name) => `「${name}」を削除しますか？`,
  labelTrash: (name) => `「${name}」をゴミ箱に移動しますか？`,
  labelDelete: (name) => `「${name}」を削除`,
  checking: (name) => (
    <>ワークスペース「{name}」が使われていないか確認しています…</>
  ),
  checkFailedTitle: (name) => (
    <>ワークスペース「{name}」を確認できませんでした</>
  ),
  close: "閉じる",
  recheck: "もう一度確認",
  blockedTitle: (name) => <>現在、ワークスペース「{name}」は削除できません</>,
  inUse: "次のものがワークスペースを使っています。何も移動していません。",
  notBlocking: "会話やGitの変更があっても、削除はできます。",
  permanentTitle: (name) => <>「{name}」を削除しますか？</>,
  allRemote: (remote) => (
    <>
      すべてリモート{remote}
      に保存されているため、ワークスペースを完全に削除します。クローンすると元に戻せます。
    </>
  ),
  noChanges: "変更も新しいファイルもありません",
  allCommits: (fetched) =>
    `すべてのコミットがリモートにあります${fetched ? `（${fetched}にフェッチ）` : ""}`,
  noStash: "stashのエントリはありません",
  fetchFirst:
    "削除の前に、リモートをもう一度フェッチします。リモートに足りないものがあれば、ワークスペースはゴミ箱に移動します。",
  ignoredLost: "Gitが無視するファイルは失われます：",
  andMore: (n) => `、ほか${n}個`,
  cancel: "キャンセル",
  deletePermanently: "完全に削除",
  notGit:
    "このディレクトリはGitリポジトリではないため、内容はここにしかありません。",
  trashTitle: (name) => <>「{name}」をゴミ箱に移動しますか？</>,
  restoreFrom: (place, size, more) =>
    `「${place}」から復元できます${size ? `（${size}${more ? "超" : ""}）` : ""}。`,
  onlyHereLead:
    "次のものはここにしかないため、すぐには削除せず、ゴミ箱に移動します：",
  moveToTrash: "ゴミ箱に移動",
  usageLabel: (usage, limit, trash) =>
    `使用量${usage} / ${limit}${trash !== undefined ? `、ゴミ箱${trash}` : ""}`,
  usageOther: "その他のファイル",
  trash: "ゴミ箱",
  empty: "ゴミ箱は空です。",
  nameTaken: (path) =>
    `${path}はすでに使われています。先に名前を変更するか削除してください。`,
  parentMissing:
    "復元先のフォルダがありません。復元する前に、元のフォルダをもう一度作成してください。",
  unknownPlace: "元の場所がわからないため、削除しかできません。",
  restoreUnknown: "現在、復元できるか確認できません。",
  deleted: (when) => `${when}に削除`,
  size: (size, more) => `${size}${more ? "超" : ""}`,
  conversations: (n) => `会話${n}件`,
  onlyHereChip: "ここだけ",
  restoreNamed: (name) => `「${name}」を復元`,
  restore: "復元",
  purgeNamed: (name) => `「${name}」を完全に削除…`,
  purge: "完全に削除…",
  purgeLabel: (name) => `「${name}」を完全に削除しますか？`,
  purgeTitle: (name) => <>「{name}」を完全に削除しますか？</>,
  cannotUndo: (size) =>
    `この操作は元に戻せません。${size ? `${size}の空きができます。` : ""}`,
  reading: "内容を読み込んでいます…",
  folderRemoved: "フォルダとその内容を、このサーバーから削除します。",
  lostForever: "次のものはここにしかないため、完全に失われます：",
  everythingRemote: (remote) => <>すべてリモート{remote}にあります。</>,
  emptyQuestion: "ゴミ箱を空にしますか？",
  emptyBody: (count, size) =>
    `${count}個の項目を完全に削除します。${size ? `${size}の空きができます。` : ""}この操作は元に戻せません。`,
  emptyTrash: "ゴミ箱を空にする",

  usage: "使用量",
  usageFailed: "ストレージの情報を取得できませんでした。",
  usageLoading: "ストレージの情報を取得しています…",
  sharedFree: (free, capacity) => (
    <>
      サーバーのディスクの空き容量は{free}です（全体{capacity}）。
    </>
  ),
  sharedNote:
    "このサーバーには、ユーザーごとのストレージの上限がありません。全員のホームディレクトリが同じディスクにあるため、誰のファイルでもディスクをいっぱいにする可能性があります。",
  restored: (name, path) => `「${name}」を復元しました：${path}`,
  restoredOther: (name, path) =>
    `${name}を復元しましたが、現在その名前の場所には別のものがあります。${path}を確認してください。`,
  purged: (name, size) =>
    `${name}を完全に削除しました。${size ? `${size}の空きができました。` : ""}`,
  notPurged: (why) => `削除していません：${why}`,
  partlyPurged: (n) =>
    `一部を削除できませんでした（${n}個）。もう一度お試しください。`,
  emptied: "ゴミ箱を空にしました。",
  keptPartial: "一部を削除できませんでした。",
  keptChanged: "別の項目に変わっていました。",
  emptiedSome: (deleted, kept, why) =>
    `${deleted}個を削除し、${kept}個が残りました。${why}`,
  emptyOpen: "ゴミ箱を空にする…",
  trashIntro: (dir, tool) => (
    <>
      削除したフォルダは、完全に削除するまで、そのままここに残ります。場所は
      {dir}（自分のホームディレクトリのゴミ箱）で、{tool}からも見えます。
    </>
  ),
  trashReadFailed: "ゴミ箱を読み込めませんでした。",
  retry: "再試行",
  trashReading: "ゴミ箱を読み込んでいます…",
  showingFirst: (n) => `最初の${n}個を表示しています。`,
});
