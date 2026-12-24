import { locale } from "../../../i18n";
import { editorConflictText } from "../../editorConflict";

export default locale("ja", editorConflictText, {
  agentChanged: "エージェントが同じ行を変更しました",
  diskChanged: "ディスク上で同じ行が変更されました",
  agents: "エージェント",
  disks: "ディスク",
  yoursBelow:
    "自分の行は下に赤で表示しています。どちらを残すか選んでください。",
  chooseOne: "どちらを残すか選んでください。",
  lineDeleted: "（行を削除）",
  yours: "自分",
  both: "両方",
});
