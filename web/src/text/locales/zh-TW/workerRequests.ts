import { locale } from "../../../i18n";
import { workerRequestsText } from "../../workerRequests";

const actions =
  "請檢查工作的狀態。把應該納入的工作保留下來，並捨棄內容已合併或已發布的副本。如果分支已完成、沒有未提交的變更，且工作屬於來源分支，請將它合併到來源分支。未完成的工作請繼續做。只有在還有尚未合併、其他地方也沒有的工作，而且需要做出我會在意的決定時，才詢問我。";

export default locale("zh-TW", workerRequestsText, {
  // Rows are matched to a request by the English or Finnish marker
  // (app/workerRequests.ts), so this one contains the English marker whole.
  marker: (runId) => `執行記錄：Taskfleet run ${runId}`,
  at: (time) => `在${time}`,
  merged: "已合併，工作樹還在",
  failed: (when) => `${when}失敗，工作已保留`,
  ended: (when) => `${when}結束，未合併，工作已保留`,
  branch: (branch) => `分支${branch}`,
  worktree: (path) => `工作樹${path}`,
  line: (title, facts, what) => `「${title}」（${facts}）：${what}`,
  startedBy: (parent) => `它是由對話「${parent}」啟動的。`,
  one: (line, from) => `請處理工作代理${line}。${from}\n\n${actions}`,
  manyStartedBy: (parent) => `這些工作代理是由對話「${parent}」啟動的。\n`,
  many: (n, list, from) =>
    `請處理以下${n}個已結束的工作代理：\n${list}\n${from}\n請分別處理每個工作代理。${actions}`,
});
