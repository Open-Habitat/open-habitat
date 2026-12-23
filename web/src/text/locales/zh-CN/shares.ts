import { formatNumber, locale } from "../../../i18n";
import { sharesText } from "../../shares";

export default locale("zh-CN", sharesText, {
  title: "产出",
  summary: (pub: number, own: number, past: number, named: number) =>
    `${formatNumber(pub)}个公开，${named ? `${formatNumber(named)}个与指定人员共享，` : ""}${formatNumber(own)}个仅自己可见，${formatNumber(past)}个已过期或移除`,
  filters: {
    all: "全部",
    public: "公开",
    named: "指定人员",
    private: "仅自己",
    past: "已过期",
  },
  empty: "还没有产出",
  emptyHelp:
    "智能体提供给你的视图和文件会显示在这里，无论是仅自己可见还是通过链接共享。",
  loading: "正在加载产出…",
  failed: "无法加载产出。",
  retry: "重试",
  gone: "内容已移除",
  unknown: "对话不可用",
  archived: "已归档",
  count: (n: number) => `${formatNumber(n)}个产出`,
  shared: (date: string) => `创建于${date}`,
  from: "来自对话",
  ended: (date: string) => `公开访问已于${date}结束`,
  hint: "在公开访问结束之前，任何拥有该地址的人都可以打开此内容。",
  address: "共享地址",
  noMatches: "此分组中没有产出。",
});
