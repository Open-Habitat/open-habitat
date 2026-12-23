import { locale } from "../../../i18n";
import { helperArchiveText } from "../../helperArchive";

export default locale("zh-CN", helperArchiveText, {
  incomplete:
    "未能读取所有协助智能体的状态，因此列表中可能缺少一些协助智能体。",
  loading: "正在读取协助智能体状态…",
  close: "关闭",
  branch: "打开分支",
  branchTitle: "协助智能体的分支",
  branchUnavailable: "无法获取分支详情。",
  restored: "已从归档中恢复 · 协助智能体已恢复但未启动",
  working: (n) => `第${n}轮未完成 · 保留在分支上`,
  unlanded: (n) => `第${n}轮已报告 · 工作在分支上，未合并`,
  unconfirmed: "尚未确认是否已合并",
  landed: "已报告的轮次均已合并",
  source: "源分支",
  worktree: "工作树",
});
