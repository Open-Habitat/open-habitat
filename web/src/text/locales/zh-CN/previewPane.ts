import { locale } from "../../../i18n";
import { previewPaneText } from "../../previewPane";

export default locale("zh-CN", previewPaneText, {
  nothingSelected: "未选择任何内容。",
  source: "来源",
  runsAtOnce: "选择后立即运行。不会向智能体发送任何内容。",
  terminalOnly:
    "此扩展命令会在智能体的终端中打开菜单，因此无法在浏览器中运行。",
  addsSkill: "添加到消息开头。发送消息后，智能体会加载该技能。",
  addsPrompt: "添加到消息开头。发送消息后，智能体会展开该模板。",
  addsCommand: "添加到消息开头。发送消息后，智能体会运行该命令。",
  previewFailed: "无法加载预览。",
  reading: "正在读取…",
  binary: "二进制文件：无法预览。",
  changedState: "已更改：自上次提交以来的更改。",
  untrackedState: "新文件，尚未纳入Git。",
  changedBeneath: (n) => `${n}个文件已更改`,
  emptyFolder: "文件夹为空。",
});
