import { locale } from "../../../i18n";
import { worktreeCleanupText } from "../../worktreeCleanup";

export default locale("zh-CN", worktreeCleanupText, {
  keptPartial: "部分内容未删除。",
  keptChanged: "它已发生变化。",
  branchKept: (branch, moved) =>
    `分支${branch}已保留，因为${moved ? "它已发生变化" : "它正在使用中"}。`,
  removed: (n) => `已清理${n}个工作树。`,
  title: "工作树",
  cleanAll: (n) => `清理所有已合并的工作树${n ? `（${n}）` : ""}…`,
  intro: (all) =>
    `${all ? "所有工作区中" : ""}Git当前识别到的链接工作树。合并和其他Git工作由智能体在对话中完成；你可以在此处移除工作树。正在进行的Taskfleet运行所用的工作树不会被移除。`,
  readFailed: "无法读取工作树。",
  retry: "重试",
  reading: "正在读取工作树…",
  first: (n) => `当前显示前${n}个。`,
  incomplete: "无法读取部分工作区的工作树，因此列表可能不完整。",
});
