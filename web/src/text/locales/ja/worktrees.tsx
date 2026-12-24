import { locale } from "../../../i18n";
import { worktreesText } from "../../worktrees";

export default locale("ja", worktreesText, {
  state: {
    merged: "マージ済み",
    unmerged: "未マージ",
    dirty: "変更あり",
    missing: "ディレクトリなし",
    locked: "ロック中",
    unknown: "状態不明",
  },
  action: {
    remove: "削除…",
    commit: "保存して削除…",
    force: "強制削除…",
    prune: "登録を整理",
  },
  none: "リンクされたワークツリーはありません。",
  list: "ワークツリー",
  detached: "デタッチされたHEAD",
  over: "少なくとも",
  conversations: (n) => `会話${n}件`,
  locked: "このワークツリーはGitでロックされています",
  lockedEnd: "。ロックされたワークツリーは削除しません。",
  ignoredLost: "Gitが無視するファイルは失われます：",
  ignoredMore: (n) => `、ほか${n}個`,
  titleCommit: (name) => `変更を保存して、${name}を削除しますか？`,
  titleForce: (name) => `${name}を強制削除しますか？`,
  titleRemove: (name) => `${name}を削除しますか？`,
  runState: {
    working: "ワーカーが作業中です。このワークツリーは削除できません。",
    waiting:
      "ワーカーがあなたの判断を待っています。このワークツリーは削除できません。",
    attention: "ワーカーへの対応が必要です。このワークツリーは削除できません。",
    ended: "終了した実行が残したワークツリーです。",
  },
  askParent:
    "ワーカーを開始した会話で続けてください。エージェントに、実行を完了させるかキャンセルするよう頼んでください。",
  askCleanup:
    "この状態では、ブラウザから削除できません。ワークスペースのエージェントに整理を頼んでください。",
  leadCommit:
    "変更と新しいファイルを保存してから、作業コピーを削除します。保存した作業は残ります。ワークスペースのエージェントに復元を頼めます。",
  leadForce:
    "ディレクトリを削除します。次のものは完全に失われ、元に戻せません。",
  forceBranchKept:
    "以前に保存した作業は残ります。ワークスペースのエージェントに復元を頼めます。",
  leadMerged:
    "作業コピーを削除します。保存した作業はすでにワークスペースにマージされていて、そこに残ります。",
  leadRemove: "作業コピーを削除します。",
  branchKept:
    "保存した作業は残ります。ワークスペースのエージェントに復元を頼めます。",
  typeName: (name) => <>確認のため{name}と入力してください</>,
  inUse: "次のものがワークツリーを使っているため、削除しませんでした：",
  cancel: "キャンセル",
  confirmCommit: "保存して削除",
  confirmForce: "強制削除",
  confirmRemove: "削除",
  cleanTitle: "マージ済みのワークツリーを整理しますか？",
  cleanLead: (n) =>
    n === 1
      ? "このワークツリーのディレクトリとブランチを削除します。"
      : `これら${n}個のワークツリーのディレクトリとブランチを削除します。`,
  cleanSafe: "ブランチはマージ済みのため、コミットした内容は失われません。",
  ignoredLostFrom: "次のワークツリーでは、Gitが無視するファイルが失われます：",
  cleanConfirm: (n) => `ワークツリー${n}個を整理`,
  fileOperation: "ファイルの処理が進行中です。",
  fileOperationHow: "処理が終わるまで待ってください。",
  process: "プロセス",
  processEnd: "がワークツリーのディレクトリで動いています。",
  processHow:
    "このプロセスを終了してよいか、エージェントに確認を頼んでください。",
  run: "Taskfleetの実行",
  runEnd: "がこのワークツリーを所有しています。",
  runHow:
    "ワークツリーをどうするかは、この実行が決めます。終わるまで待つか、次のコマンドでキャンセルしてください：",
  nestedWorktree: "ワークツリーの中に別のワークツリーがあります：",
  nestedWorktreeHow: "先に内側のワークツリーを削除してください。",
  nestedRepo: "ワークツリーの中に別のGitリポジトリがあります：",
  nestedRepoHow:
    "その履歴と変更はブランチに保存されません。先に移動または削除してください。",
  outsideHome: "ワークツリーがホームディレクトリの外にあります：",
  outsideHomeHow:
    "ブラウザから削除できるのは、ホームディレクトリにあるワークツリーだけです。これはgit worktree removeで削除してください。",
  mount: "ワークツリーの下にマウントがあります：",
  mountHow: "先にマウントを解除してください。",
  unknown:
    "ワークツリーを読み取れなかったか、ディレクトリがこのワークツリーのものではなくなっています。",
  unknownHow: "git worktree listで状況を確認してください。",
  changed: (n) => `変更されたファイル${n}個`,
  untracked: (n) => `新しいファイル${n}個`,
  ahead: (n, base) => `ブランチ${base}にないコミット${n}件`,
  unreachable: "どのブランチにも含まれないコミットがある、デタッチされたHEAD",
  refusals: {
    worktree_missing: "このワークツリーはもうありません。一覧を更新しました。",
    worktree_changed:
      "一覧を読み取ったあとに、ワークツリーが変更されました。何も削除していません。一覧を確認して、もう一度お試しください。",
    worktrees_changed:
      "マージ済みのワークツリーの内訳が変わりました。何も削除していません。一覧を確認して、もう一度確定してください。",
    commit_failed:
      "変更をブランチに保存できなかったため、何も削除していません。Gitの名前とメールアドレスを確認するか、自分でコミットしてください。",
  },
  pruned: (name) => `${name}：古い登録をGitの一覧から削除しました。`,
  blocked: (name, why) => `${name}は削除しませんでした：${why}`,
  partial: (name, n) =>
    `${name}：一部が削除されずに残りました（${n}個）。一覧に表示され、もう一度削除できます。`,
  committed: "削除する前に変更を保存しました。",
  branchDeleted: "保存した作業は、ワークスペースにマージされた状態で残ります。",
  branchStays:
    "保存した作業は残ります。ワークスペースのエージェントに復元を頼めます。",
  branchStayed: (moved) =>
    `${moved ? "削除中に変更された" : "別の作業コピーで使われている"}ため、保存した作業は別に残ります。ワークスペースのエージェントに復元を頼めます。`,
  removed: (name) => `${name}を削除しました。`,
});
