import { locale } from "../../../i18n";
import { gitStatusText } from "../../gitStatus";

export default locale("zh-CN", gitStatusText, {
  commits: (n) => `${n}个提交`,
  changedFiles: (n) => `${n}个已更改的文件`,
  branch: (name) => `分支${name}`,
  branchLower: (name) => `分支${name}`,
  upstream: (ahead, behind, upstream) =>
    `${ahead}个未推送，${behind}个待从${upstream}合入`,
  upstreamUnknown: (upstream) => `跟踪分支${upstream}的状态未知`,
  baseMerged: (base, behind) => `已合并到${base}，落后${behind}个提交`,
  baseCounts: (ahead, behind, base) =>
    `比${base}领先${ahead}个提交，落后${behind}个提交`,
  worktreeOf: "工作树智能体的",
  worktreeMerged: (branch, base) => `分支${branch}，已合并到${base}。`,
  merged: "已合并",
  dialog: "Git状态",
  chipLabel: (sentence) => `${sentence}打开Git详情。`,
  chipTitleWorktree: "工作树 · 打开详情",
  chipTitle: "Git状态 · 打开详情",
  aheadOf: (commits, base) => `比${base}领先${commits}`,
  behindOf: (commits, base) => `比${base}落后${commits}`,
  unpushedN: (commits) => `${commits}未推送`,
  incomingN: (commits) => `${commits}待合入`,
  status: {
    untracked: "新文件，未跟踪",
    conflict: "冲突",
    deleted: "已删除",
    added: "已添加",
    renamed: "已重命名",
    copied: "已复制",
    modified: "已修改",
    staged: (word) => `${word} · 已暂存`,
  },
  justNow: "刚刚",
  minutesAgo: (n) => `${n}分钟前`,
  hoursAgo: (n) => `${n}小时前`,
  daysAgo: (n) => `${n}天前`,
  none: "无",
  showingNewest: (shown, total) => `共${total}个，显示最新的${shown}个。`,
  commitsUnreadable: "无法读取提交。",
  notLocal: "在本地未找到",
  close: "关闭",
  upstreamLabel: "跟踪分支",
  upstreamSub: "跟踪分支",
  unpushed: "未推送",
  incoming: "待合入",
  unpushedTitle: "未推送",
  incomingTitle: "待合入",
  noUpstream: "该分支没有跟踪分支。",
  baseLabel: "基础分支",
  baseSub: (ref, recorded) =>
    `基础分支 · ${ref}${recorded ? " · 由此创建分支" : ""}`,
  ahead: "领先",
  behind: "落后",
  allInBase: (base) => `所有提交都已在${base}中。`,
  aheadTitle: (base) => `领先于${base}`,
  behindTitle: (base) => `落后于${base}`,
  recentCommits: "最近的提交",
  changes: "更改",
  readError: "无法读取Git状态。当前显示的状态未经确认。",
  reading: "正在读取Git状态…",
  noChanges: "自最近一次提交以来没有更改。",
  showingFirst: (shown, total) => `共${total}个，显示前${shown}个。`,
  fetchedAt: (age, time) => (
    <>
      远程信息获取时间：{age}（{time}）。
    </>
  ),
  fetchUnknown: "最近一次获取的时间未知。",
  incomingNote: (readAt) =>
    `待合入的提交以最近一次获取为准${readAt ? `；状态读取于${readAt}` : ""}。`,
  fetchTitle: "以你自己的用户身份运行git fetch。不会更改分支或文件。",
  fetching: "正在刷新…",
  fetch: "刷新状态",
  fetchNote:
    "刷新会获取远程仓库的信息（git fetch）并读取本地状态。它不会更改工作分支或文件。如需将更改合入工作分支，请让智能体执行（pull --rebase）。",
});
