import { locale } from "../../../i18n";
import { workerRequestsText } from "../../workerRequests";

const actions =
  "請檢查工作狀態。保留應納入的工作，捨棄內容已合併或已釋出的副本。如果分支上的工作已完成、沒有未提交的變更，且屬於源分支，請將其合併到源分支。繼續未完成的工作。只有當存在別處沒有儲存的未合併工作，且處理方式涉及我會在意的決定時，才詢問我。";

export default locale("zh-TW", workerRequestsText, {
  // Rows are matched to a request by the English or Finnish marker
  // (app/workerRequests.ts), so this one contains the English marker whole.
  marker: (runId) => `執行標識：Taskfleet run ${runId}`,
  at: (time) => `於${time}`,
  merged: "已合併，工作樹仍保留",
  failed: (when) => `${when}失敗，工作已保留`,
  ended: (when) => `${when}結束，未合併，工作已保留`,
  branch: (branch) => `分支${branch}`,
  worktree: (path) => `工作樹${path}`,
  line: (title, facts, what) => `「${title}」（${facts}）：${what}`,
  startedBy: (parent) => `它由對話「${parent}」啟動。`,
  one: (line, from) => `請處理工作代理${line}。${from}\n\n${actions}`,
  manyStartedBy: (parent) => `這些工作代理由對話「${parent}」啟動。\n`,
  many: (n, list, from) =>
    `請處理以下${n}個已結束的工作代理：\n${list}\n${from}\n請分別處理每個工作代理。${actions}`,
});
