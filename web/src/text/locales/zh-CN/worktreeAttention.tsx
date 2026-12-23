import { locale } from "../../../i18n";
import { worktreeAttentionText } from "../../worktreeAttention";

export default locale("zh-CN", worktreeAttentionText, {
  count: (n, size) => `${n} · ${size}`,
  intro: "智能体在此工作区中的工作副本。当前显示需要你处理的项目。",
  nothing: "没有需要你处理的项目。",
  kind: {
    helper: "协助智能体",
    worker: "工作智能体",
    ended: "工作智能体，已结束",
    none: "工作树",
  },
  from: (conversation, tag) => (
    <>
      来自{conversation} {tag}
    </>
  ),
  archived: "已归档",
  active: "进行中",
  helperWaiting: "协助智能体会保留此工作副本，供下一轮使用。",
  helperLanded: "所有轮次均已合并。",
  helperWorking: "协助智能体正在此处进行本轮工作。",
  helperAttention:
    "协助智能体的工作已停滞或尚未合并，因此它不会自行释放工作副本。智能体会在对话中处理。",
  workerWorking: "工作智能体正在此处执行任务。工作完成后，主智能体会将其合并。",
  workerWaiting: "工作智能体已完成任务，正在等待智能体合并或舍弃其工作。",
  workerAttention: "工作智能体已停滞。智能体会在对话中决定如何处理。",
  archivedNobody: "对话已归档，因此在你恢复对话之前，不会有智能体处理。",
  ended: "工作智能体已结束，此工作副本不再有人使用。",
  none: "没有智能体保留此工作树。",
  merged: "工作已合并，因此删除不会丢失任何内容。",
  ahead: (n) => `如果删除工作副本，其中的${n}个提交会保留在分支上。`,
  dirty: "其中有未保存的更改。",
  missing: "目录已被删除，但Git中仍有其记录。",
  releases: (when) => `将于${when}自动释放。`,
  releasesSoon: "即将自动释放。",
  today: (time) => `今天${time}`,
  tomorrow: (time) => `明天${time}`,
  on: (date) => date,
  restore: "恢复对话",
  open: "打开对话",
  gitFacts: "Git详细信息",
  directory: "目录",
  branch: "分支",
  size: "大小",
  run: "Taskfleet运行",
  aheadOf: (n, base) => `${n}个提交不在分支${base}上`,
  mergedInto: "已合并",
  rest: (n) => `另有${n}个无需你处理`,
  restRelease: (names) => `${names}会自动释放`,
  restWaiting: (names) => `${names}正在等待智能体`,
  restWorking: (names) => `${names}正在工作`,
});
