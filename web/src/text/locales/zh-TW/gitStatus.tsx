import { locale } from "../../../i18n";
import { gitStatusText } from "../../gitStatus";

export default locale("zh-TW", gitStatusText, {
  commits: (n) => `${n}個提交`,
  changedFiles: (n) => `${n}個已變更的檔案`,
  branch: (name) => `分支${name}`,
  branchLower: (name) => `分支${name}`,
  upstream: (ahead, behind, upstream) =>
    `${ahead}個未推送，${behind}個待從${upstream}合入`,
  upstreamUnknown: (upstream) => `跟蹤分支${upstream}的狀態未知`,
  baseMerged: (base, behind) => `已合併到${base}，落後${behind}個提交`,
  baseCounts: (ahead, behind, base) =>
    `比${base}領先${ahead}個提交，落後${behind}個提交`,
  worktreeOf: "工作樹代理的",
  worktreeMerged: (branch, base) => `分支${branch}，已合併到${base}。`,
  merged: "已合併",
  dialog: "Git狀態",
  chipLabel: (sentence) => `${sentence}開啟Git詳情。`,
  chipTitleWorktree: "工作樹 · 開啟詳情",
  chipTitle: "Git狀態 · 開啟詳情",
  aheadOf: (commits, base) => `比${base}領先${commits}`,
  behindOf: (commits, base) => `比${base}落後${commits}`,
  unpushedN: (commits) => `${commits}未推送`,
  incomingN: (commits) => `${commits}待合入`,
  status: {
    untracked: "新檔案，未跟蹤",
    conflict: "衝突",
    deleted: "已刪除",
    added: "已新增",
    renamed: "已重新命名",
    copied: "已複製",
    modified: "已修改",
    staged: (word) => `${word} · 已暫存`,
  },
  justNow: "剛剛",
  minutesAgo: (n) => `${n}分鐘前`,
  hoursAgo: (n) => `${n}小時前`,
  daysAgo: (n) => `${n}天前`,
  none: "無",
  showingNewest: (shown, total) => `共${total}個，顯示最新的${shown}個。`,
  commitsUnreadable: "無法讀取提交。",
  notLocal: "在本地未找到",
  close: "關閉",
  upstreamLabel: "跟蹤分支",
  upstreamSub: "跟蹤分支",
  unpushed: "未推送",
  incoming: "待合入",
  unpushedTitle: "未推送",
  incomingTitle: "待合入",
  noUpstream: "該分支沒有跟蹤分支。",
  baseLabel: "基礎分支",
  baseSub: (ref, recorded) =>
    `基礎分支 · ${ref}${recorded ? " · 由此建立分支" : ""}`,
  ahead: "領先",
  behind: "落後",
  allInBase: (base) => `所有提交都已在${base}中。`,
  aheadTitle: (base) => `領先於${base}`,
  behindTitle: (base) => `落後於${base}`,
  recentCommits: "最近的提交",
  changes: "變更",
  readError: "無法讀取Git狀態。目前顯示的狀態未經確認。",
  reading: "正在讀取Git狀態…",
  noChanges: "自最近一次提交以來沒有變更。",
  showingFirst: (shown, total) => `共${total}個，顯示前${shown}個。`,
  fetchedAt: (age, time) => (
    <>
      遠端資訊獲取時間：{age}（{time}）。
    </>
  ),
  fetchUnknown: "最近一次獲取的時間未知。",
  incomingNote: (readAt) =>
    `待合入的提交以最近一次獲取為準${readAt ? `；狀態讀取於${readAt}` : ""}。`,
  fetchTitle: "以你自己的使用者身分執行git fetch。不會變更分支或檔案。",
  fetching: "正在重新整理…",
  fetch: "重新整理狀態",
  fetchNote:
    "重新整理會獲取遠端儲存庫的資訊（git fetch）並讀取本地狀態。它不會變更工作分支或檔案。如需將變更合入工作分支，請讓代理執行（pull --rebase）。",
});
