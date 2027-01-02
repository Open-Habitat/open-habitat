import { formatNumber, locale } from "../../../i18n";
import { newWorkspaceMarksText } from "../../newWorkspaceMarks";

export default locale("zh-TW", newWorkspaceMarksText, {
  section: "新工作區",
  start: "開始",
  startIn: (name) => `在 ${name} 中開始對話`,
  more: (n) => `另有 ${formatNumber(n)} 個`,
  fewer: "只顯示一個",
  badge: "新",
  newPlace: (name) => `${name}，新工作區`,
  moreNew: (n) => `另有 ${formatNumber(n)} 個新工作區…`,
  noConversations: "還沒有對話",
});
