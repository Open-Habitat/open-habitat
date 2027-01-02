import { formatNumber, locale } from "../../../i18n";
import { newWorkspaceMarksText } from "../../newWorkspaceMarks";

export default locale("ja", newWorkspaceMarksText, {
  section: "新しいワークスペース",
  start: "開始",
  startIn: (name) => `${name}で会話を始める`,
  more: (n) => `ほか${formatNumber(n)}件`,
  fewer: "1件だけ表示",
  badge: "新規",
  newPlace: (name) => `${name}、新しいワークスペース`,
  moreNew: (n) => `ほか${formatNumber(n)}件の新規ワークスペース…`,
  noConversations: "まだ会話がありません",
});
