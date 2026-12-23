import { locale } from "../../../i18n";
import { conversationArchiveText } from "../../conversationArchive";

const workers = (n: number, what: string) =>
  n === 1 ? `工作代理${what}` : `${n}個工作代理${what}`;

export default locale("zh-TW", conversationArchiveText, {
  heading: "封存",
  filter: "按標題查詢",
  noMatch: (q) => `封存中沒有標題包含「${q}」的對話。`,
  groups: {
    today: "今天",
    yesterday: "昨天",
    week: "本週早些時候",
    older: "更早",
  },
  today: (time) => time,
  yesterday: (time) => `昨天${time}`,
  restore: (title) => `恢復${title}`,
  restored: (title, helpers) =>
    `已恢復：${title}。它已回到開啟的對話中${helpers ? "，其協助代理也已恢復，但未啟動" : ""}。`,
  traces: {
    helper: (name) => `協助代理${name}`,
    helperOpen: (name) =>
      `協助代理${name}正在等待 · 分支上有工作，未確認是否已合併`,
    helperWorking: (name) => `協助代理${name}正在進行一回合工作`,
    helperUnknown: (name) => `協助代理${name}的狀態未知`,
    helperLanded: (name) => `協助代理${name}正在等待 · 已全部合併`,
    merged: (n) => workers(n, "的工作已合併"),
    unmerged: (n) => workers(n, "的工作仍在分支上"),
    failed: (n) => workers(n, "失敗"),
    working: (n) => workers(n, "正在執行"),
  },
  foot: {
    archived: (at) => `封存於${at}。你可以閱讀；如需繼續，請先恢復。`,
    archivedUndated: "已封存。你可以閱讀；如需繼續，請先恢復。",
    restore: "恢復",
  },
});
