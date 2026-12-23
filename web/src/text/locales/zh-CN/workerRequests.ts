import { locale } from "../../../i18n";
import { workerRequestsText } from "../../workerRequests";

const actions =
  "请检查工作状态。保留应纳入的工作，舍弃内容已合并或已发布的副本。如果分支上的工作已完成、没有未提交的更改，且属于源分支，请将其合并到源分支。继续未完成的工作。只有当存在别处没有保存的未合并工作，且处理方式涉及我会在意的决定时，才询问我。";

export default locale("zh-CN", workerRequestsText, {
  // Rows are matched to a request by the English or Finnish marker
  // (app/workerRequests.ts), so this one contains the English marker whole.
  marker: (runId) => `运行标识：Taskfleet run ${runId}`,
  at: (time) => `于${time}`,
  merged: "已合并，工作树仍保留",
  failed: (when) => `${when}失败，工作已保留`,
  ended: (when) => `${when}结束，未合并，工作已保留`,
  branch: (branch) => `分支${branch}`,
  worktree: (path) => `工作树${path}`,
  line: (title, facts, what) => `“${title}”（${facts}）：${what}`,
  startedBy: (parent) => `它由对话“${parent}”启动。`,
  one: (line, from) => `请处理工作智能体${line}。${from}\n\n${actions}`,
  manyStartedBy: (parent) => `这些工作智能体由对话“${parent}”启动。\n`,
  many: (n, list, from) =>
    `请处理以下${n}个已结束的工作智能体：\n${list}\n${from}\n请分别处理每个工作智能体。${actions}`,
});
