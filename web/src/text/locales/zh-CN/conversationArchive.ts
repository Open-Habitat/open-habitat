import { locale } from "../../../i18n";
import { conversationArchiveText } from "../../conversationArchive";

const workers = (n: number, what: string) =>
  n === 1 ? `工作智能体${what}` : `${n}个工作智能体${what}`;

export default locale("zh-CN", conversationArchiveText, {
  heading: "归档",
  filter: "按标题查找",
  noMatch: (q) => `归档中没有标题包含“${q}”的对话。`,
  groups: {
    today: "今天",
    yesterday: "昨天",
    week: "本周早些时候",
    older: "更早",
  },
  today: (time) => time,
  yesterday: (time) => `昨天${time}`,
  restore: (title) => `恢复${title}`,
  restored: (title, helpers) =>
    `已恢复：${title}。它已回到打开的对话中${helpers ? "，其协助智能体也已恢复，但未启动" : ""}。`,
  traces: {
    helper: (name) => `协助智能体${name}`,
    helperOpen: (name) =>
      `协助智能体${name}正在等待 · 分支上有工作，未确认是否已合并`,
    helperWorking: (name) => `协助智能体${name}正在进行一轮工作`,
    helperUnknown: (name) => `协助智能体${name}的状态未知`,
    helperLanded: (name) => `协助智能体${name}正在等待 · 已全部合并`,
    merged: (n) => workers(n, "的工作已合并"),
    unmerged: (n) => workers(n, "的工作仍在分支上"),
    failed: (n) => workers(n, "失败"),
    handedOver: (n) => workers(n, "在等待后续工作智能体"),
    working: (n) => workers(n, "正在运行"),
  },
  foot: {
    archived: (at) => `归档于${at}。你可以阅读；如需继续，请先恢复。`,
    archivedUndated: "已归档。你可以阅读；如需继续，请先恢复。",
    restore: "恢复",
  },
});
