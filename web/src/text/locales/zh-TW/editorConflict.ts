import { locale } from "../../../i18n";
import { editorConflictText } from "../../editorConflict";

export default locale("zh-TW", editorConflictText, {
  agentChanged: "代理改了同一行",
  diskChanged: "磁碟上的同一行已變更",
  agents: "代理的版本",
  disks: "磁碟上的版本",
  yoursBelow: "你的那一行以紅色顯示在下方。請選擇要保留哪一個。",
  chooseOne: "請選擇要保留哪一個。",
  lineDeleted: "（已刪除這一行）",
  yours: "你的版本",
  both: "兩者都保留",
});
