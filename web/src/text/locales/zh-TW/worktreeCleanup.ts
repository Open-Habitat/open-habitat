import { locale } from "../../../i18n";
import { worktreeCleanupText } from "../../worktreeCleanup";

export default locale("zh-TW", worktreeCleanupText, {
  keptPartial: "部分內容未刪除。",
  keptChanged: "它已發生變化。",
  branchKept: (branch, moved) =>
    `分支${branch}已保留，因為${moved ? "它已發生變化" : "它正在使用中"}。`,
  removed: (n) => `已清理${n}個工作樹。`,
  title: "工作樹",
  cleanAll: (n) => `清理所有已合併的工作樹${n ? `（${n}）` : ""}…`,
  intro: (all) =>
    `${all ? "所有工作區中" : ""}Git目前識別到的連結工作樹。合併和其他Git工作由代理在對話中完成；你可以在此處移除工作樹。正在進行的Taskfleet執行所用的工作樹不會被移除。`,
  readFailed: "無法讀取工作樹。",
  retry: "重試",
  reading: "正在讀取工作樹…",
  first: (n) => `目前顯示前${n}個。`,
  incomplete: "無法讀取部分工作區的工作樹，因此列表可能不完整。",
});
