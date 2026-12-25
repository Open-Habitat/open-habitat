import { locale } from "../../../i18n";
import { conversationArchiveText } from "../../conversationArchive";

const workers = (n: number, what: string) =>
  n === 1 ? `工作代理${what}` : `${n}個工作代理${what}`;

export default locale("zh-TW", conversationArchiveText, {
  heading: "封存",
  filter: "依標題尋找",
  noMatch: (q) => `封存中沒有標題為「${q}」的對話。`,
  groups: {
    today: "今天",
    yesterday: "昨天",
    week: "本週稍早",
    older: "更早",
  },
  today: (time) => time,
  yesterday: (time) => `昨天${time}`,
  restore: (title) => `還原${title}`,
  restored: (title, helpers) =>
    `已還原：${title}。它已回到開啟的對話中${helpers ? "，協助代理也一併還原，但沒有啟動" : ""}。`,
  traces: {
    helper: (name) => `協助代理${name}`,
    helperOpen: (name) => `協助代理${name}等待中 · 分支上有工作，尚未確認合併`,
    helperWorking: (name) => `協助代理${name}正在進行一輪工作`,
    helperUnknown: (name) => `協助代理${name}的狀態不明`,
    helperLanded: (name) => `協助代理${name}等待中 · 已全部合併`,
    merged: (n) => workers(n, "的工作已合併"),
    unmerged: (n) => workers(n, "的工作還在分支上"),
    failed: (n) => workers(n, "失敗"),
    handedOver: (n) => workers(n, "正在等待後續工作代理"),
    working: (n) => workers(n, "執行中"),
  },
  foot: {
    archived: (at) => `封存於${at}。可以閱讀；如要繼續，請先還原。`,
    archivedUndated: "已封存。可以閱讀；如要繼續，請先還原。",
    restore: "還原",
  },
});
