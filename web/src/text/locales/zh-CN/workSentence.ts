import { locale } from "../../../i18n";
import { workSentenceText } from "../../workSentence";

export default locale("zh-CN", workSentenceText, {
  unknown: "工作状态未知",
  noChanges: "还没有更改",
  commits: (n) => `${n}个提交`,
  changes: (n) => `${n}项更改`,
  merged: "已合并",
  closed: "已关闭",
  checkFailed: (n) => (n === 1 ? "一项检查失败" : `${n}项检查失败`),
  failedShort: "失败",
  checksRunning: "检查正在运行",
  runningShort: "正在运行",
  checksPassed: "检查已通过",
  passedShort: "已通过",
  noChecks: "没有检查",
  prName: (n, draft) => `拉取请求 #${n}${draft ? "（草稿）" : ""}`,
  sentenceUnknown: "工作状态未知：Git未返回工作智能体分支的信息。",
  sentenceNoChanges: "还没有更改。",
  onBranch: (n) => `分支上有${n}个提交`,
  uncommitted: (n) => `${n}个文件未提交`,
  lines: (added, removed) => `新增${added}行，删除${removed}行。`,
  sourceBranch: "源分支",
  behind: (branch, n) => `${branch}已新增${n}个提交。`,
  pr: (n, draft, checks) =>
    `拉取请求 #${n}${draft ? "（草稿）" : ""}：${checks}。`,
  noPr: "没有拉取请求。",
  prUnknown: "无法获取拉取请求信息。",
});
