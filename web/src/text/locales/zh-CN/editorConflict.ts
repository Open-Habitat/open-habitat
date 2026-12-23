import { locale } from "../../../i18n";
import { editorConflictText } from "../../editorConflict";

export default locale("zh-CN", editorConflictText, {
  agentChanged: "智能体更改了同一行",
  diskChanged: "磁盘上的同一行已更改",
  agents: "智能体的版本",
  disks: "磁盘上的版本",
  yoursBelow: "你的那一行以红色显示在下方。请选择保留哪一个。",
  chooseOne: "请选择保留哪一个。",
  lineDeleted: "（该行已删除）",
  yours: "你的版本",
  both: "两者都保留",
});
