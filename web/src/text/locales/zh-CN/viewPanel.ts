import { locale } from "../../../i18n";
import { viewPanelText } from "../../viewPanel";

export default locale("zh-CN", viewPanelText, {
  frame: (title) => `智能体的视图：${title}`,
  restoreSplit: "恢复并排显示",
  restoreSplitHint: "将对话恢复到视图旁边",
  expand: "在整个窗口中显示视图",
  close: "关闭视图",
  panel: (title) => `视图：${title}`,
  failed: "无法打开视图。它可能已被移除，或者连接已断开。",
  opening: "正在打开视图…",
  navigationBlocked: "视图试图打开另一个页面",
  embedBlocked: "视图试图嵌入无法显示的页面",
  reopen: "重新打开视图",
  showConversation: "显示对话",
  showConversationState: (label) => `显示对话：${label}`,
  newReply: "新回复",
  showConversationHint: "在视图旁边显示对话",
  conversation: "对话",
  backTo: (title) => `返回：${title}`,
  editor: "编辑器",
  browser: "浏览器",
  width: "面板宽度",
  pixels: (n) => `${n}像素`,
  dragHint: "拖动可调整宽度。也可使用方向键调整，双击可重置。",
});
