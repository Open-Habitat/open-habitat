import { formatNumber, locale } from "../../../i18n";
import { newWorkspaceMarksText } from "../../newWorkspaceMarks";

export default locale("zh-CN", newWorkspaceMarksText, {
  section: "新工作区",
  start: "开始",
  startIn: (name) => `在 ${name} 中开始对话`,
  more: (n) => `另有 ${formatNumber(n)} 个`,
  fewer: "只显示一个",
  badge: "新",
  newPlace: (name) => `${name}，新工作区`,
  moreNew: (n) => `另有 ${formatNumber(n)} 个新工作区…`,
  noConversations: "还没有对话",
});
