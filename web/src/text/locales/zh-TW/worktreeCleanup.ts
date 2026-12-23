import { locale } from "../../../i18n";
import { worktreeCleanupText } from "../../worktreeCleanup";

export default locale("zh-TW", worktreeCleanupText, {
  keptPartial: "有部分內容沒有刪除。",
  keptChanged: "它已經變更。",
  branchKept: (branch, moved) =>
    `保留了分支${branch}，因為${moved ? "它已經變更" : "它正在使用中"}。`,
  removed: (n) => `已清理${n}個工作樹。`,
  title: "工作樹",
  cleanAll: (n) => `清理所有已合併的工作樹${n ? `（${n}）` : ""}…`,
  intro: (all) =>
    `Git目前看到的${all ? "所有工作區的" : ""}連結工作樹。合併和其他Git工作由代理在對話中處理；在這裡可以移除工作樹。Taskfleet正在執行的工作樹不會移除。`,
  readFailed: "無法讀取工作樹。",
  retry: "重試",
  reading: "正在讀取工作樹…",
  first: (n) => `顯示前${n}個。`,
  incomplete: "無法讀取部分工作區的工作樹，因此清單可能不完整。",
});
