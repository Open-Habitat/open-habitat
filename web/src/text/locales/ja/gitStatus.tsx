import { locale } from "../../../i18n";
import { gitStatusText } from "../../gitStatus";

export default locale("ja", gitStatusText, {
  commits: (n) => `コミット${n}件`,
  changedFiles: (n) => `変更されたファイル${n}個`,
  branch: (name) => `ブランチ${name}`,
  branchLower: (name) => `ブランチ${name}`,
  upstream: (ahead, behind, upstream) =>
    `${upstream}に対して未プッシュ${ahead}件、未取り込み${behind}件`,
  upstreamUnknown: (upstream) => `追跡ブランチ${upstream}の状態は不明`,
  baseMerged: (base, behind) => `${base}にマージ済み、${behind}件遅れ`,
  baseCounts: (ahead, behind, base) =>
    `${base}より${ahead}件先行、${behind}件遅れ`,
  worktreeOf: "ワークツリーのエージェント：",
  worktreeMerged: (branch, base) => `ブランチ${branch}、${base}にマージ済み。`,
  merged: "マージ済み",
  dialog: "Gitの状態",
  chipLabel: (sentence) => `${sentence}Gitの詳細を開く`,
  chipTitleWorktree: "ワークツリー · 詳細を開く",
  chipTitle: "Gitの状態 · 詳細を開く",
  aheadOf: (commits, base) => `${base}より${commits}先行`,
  behindOf: (commits, base) => `${base}より${commits}遅れ`,
  unpushedN: (commits) => `未プッシュの${commits}`,
  incomingN: (commits) => `未取り込みの${commits}`,
  status: {
    untracked: "新規、未追跡",
    conflict: "競合",
    deleted: "削除",
    added: "追加",
    renamed: "名前を変更",
    copied: "コピー",
    modified: "変更",
    staged: (word) => `${word} · ステージ済み`,
  },
  justNow: "たった今",
  minutesAgo: (n) => `${n}分前`,
  hoursAgo: (n) => `${n}時間前`,
  daysAgo: (n) => `${n}日前`,
  none: "なし",
  showingNewest: (shown, total) =>
    `${total}件のうち、新しい${shown}件を表示しています。`,
  commitsUnreadable: "コミットを読み取れませんでした。",
  notLocal: "ローカルにありません",
  close: "閉じる",
  upstreamLabel: "追跡ブランチ",
  upstreamSub: "追跡ブランチ",
  unpushed: "未プッシュ",
  incoming: "未取り込み",
  unpushedTitle: "未プッシュ",
  incomingTitle: "未取り込み",
  noUpstream: "このブランチには追跡ブランチがありません。",
  baseLabel: "ベースブランチ",
  baseSub: (ref, recorded) =>
    `ベースブランチ · ${ref}${recorded ? " · ここから分岐" : ""}`,
  ahead: "先行",
  behind: "遅れ",
  allInBase: (base) => `すべてのコミットが${base}に入っています。`,
  aheadTitle: (base) => `${base}より先行`,
  behindTitle: (base) => `${base}より遅れ`,
  recentCommits: "最近のコミット",
  changes: "変更",
  readError:
    "Gitの状態を読み取れませんでした。表示中の状態は確認できていません。",
  reading: "Gitの状態を読み取っています…",
  noChanges: "最後のコミット以降の変更はありません。",
  showingFirst: (shown, total) =>
    `${total}個のうち、最初の${shown}個を表示しています。`,
  fetchedAt: (age, time) => (
    <>
      リモートの最終フェッチ：{age}（{time}）。
    </>
  ),
  fetchUnknown: "最後にフェッチした時刻は不明です。",
  incomingNote: (readAt) =>
    `未取り込みのコミットは、最後にフェッチした時点の情報です。${readAt ? `状態は${readAt}に読み取りました。` : ""}`,
  fetchTitle:
    "自分のユーザーとしてgit fetchを実行します。ブランチもファイルも変更しません。",
  fetching: "更新しています…",
  fetch: "状態を更新",
  fetchNote:
    "更新すると、リモートの情報を取得し（git fetch）、ローカルの状態を読み取ります。作業中のブランチとファイルは変更しません。変更を作業中のブランチに取り込むには、エージェントに頼んでください（pull --rebase）。",
});
