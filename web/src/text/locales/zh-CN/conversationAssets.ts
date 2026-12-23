import { locale } from "../../../i18n";
import { conversationAssetsText } from "../../conversationAssets";

export default locale("zh-CN", conversationAssetsText, {
  chip: (views, files) => `视图${views}个，文件${files}个`,
  title: "对话的视图和文件",
  list: "视图和文件",
  thisConversation: "此对话",
  earlierConversation: (position) =>
    position === 1 ? "上一个对话" : `更早的对话${position}`,
  openConversation: "打开对话",
  locateInOrigin: "该卡片位于原对话中。请使用分组中的链接打开原对话。",
  close: "关闭",
  versions: (n) => `${n}个版本`,
  showVersions: "显示更早的版本",
  hideVersions: "隐藏更早的版本",
  version: (n) => `版本${n}`,
  locate: "在对话中显示",
  notLoaded: "该卡片位于对话中较早的部分。向上滚动对话即可加载。",
  unavailable: "暂时无法获取文件。",
  files: (n) => `${n}个文件`,
});
