import { locale } from "../../../i18n";
import { switcherText } from "../../switcher";

export default locale("zh-CN", switcherText, {
  dialog: "搜索对话",
  placeholder: "搜索对话",
  door: "搜索对话",
  recent: "最近打开",
  previous: "上一个",
  archived: "已归档",
  continueSearch: (q) => `继续搜索：“${q}”`,
  more: (n) => `+${n}条结果`,
  moreLabel: (n, open) => (open ? "隐藏其他结果" : `显示其他${n}条结果`),
  empty: (q) =>
    `名称和消息中都没有“${q}”的搜索结果。请尝试更短的词，或只输入词的开头。`,
  building: (indexed, total) =>
    `消息搜索正在准备：已读取${indexed}/${total}个对话。所有名称均已可搜索。`,
  unavailable:
    "消息搜索目前没有响应。名称仍可搜索，下次按键时会重新尝试搜索消息。",
  who: { user: "你", assistant: "智能体" },
  ago: (days) => (days <= 0 ? "今天" : days === 1 ? "昨天" : `${days}天前`),
  foot: (enter) =>
    `↑↓ 选择 · → 更多结果 · ← 隐藏 · ${enter} 打开到该句 · Esc 关闭`,
  jump: (q, who, ago) => `搜索结果“${q}” · ${who}，${ago}`,
  jumpSearching: (q) => `正在对话的更早部分查找“${q}”…`,
  jumpMissing: (q) => `在对话中没有找到“${q}”。它可能位于另一个分支。`,
  jumpBack: (mod) => `${mod} 继续搜索`,
  close: "关闭",
});
