import { locale } from "../../../i18n";
import { workSentenceText } from "../../workSentence";

export default locale("zh-TW", workSentenceText, {
  unknown: "工作狀態未知",
  noChanges: "還沒有變更",
  commits: (n) => `${n}個提交`,
  changes: (n) => `${n}項變更`,
  merged: "已合併",
  closed: "已關閉",
  checkFailed: (n) => (n === 1 ? "一項檢查失敗" : `${n}項檢查失敗`),
  failedShort: "失敗",
  checksRunning: "檢查正在執行",
  runningShort: "正在執行",
  checksPassed: "檢查已通過",
  passedShort: "已通過",
  noChecks: "沒有檢查",
  prName: (n, draft) => ` pull request #${n}${draft ? "（草稿）" : ""}`,
  sentenceUnknown: "工作狀態未知：Git未返回工作代理分支的資訊。",
  sentenceNoChanges: "還沒有變更。",
  onBranch: (n) => `分支上有${n}個提交`,
  uncommitted: (n) => `${n}個檔案未提交`,
  lines: (added, removed) => `新增${added}行，刪除${removed}行。`,
  sourceBranch: "源分支",
  behind: (branch, n) => `${branch}已新增${n}個提交。`,
  pr: (n, draft, checks) =>
    ` pull request #${n}${draft ? "（草稿）" : ""}：${checks}。`,
  noPr: "沒有 pull request 。",
  prUnknown: "無法獲取 pull request 資訊。",
});
