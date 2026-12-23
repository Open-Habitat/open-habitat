import { locale } from "../../../i18n";
import { startHereText } from "../../startHere";

export default locale("zh-CN", startHereText, {
  unreadable: "无法读取起始页。",
  retry: "重试",
  needsUpdateTitle: "起始页需要更新",
  needsUpdate: "请让智能体更新起始页，或用自己的话继续。",
  whatToDo: "你想做什么？",
  goalHint:
    "选择目标后，系统会在消息输入框中为你写好请求。你也可以直接给智能体写消息。",
  create: "让智能体为此工作区创建起始页。",
  introNeedsUpdate: "更新工作区简介，以及可在此处做什么的建议。",
  introAbsent: "在此创建起始页，介绍工作区并帮助你快速上手。",
  updatePage: "更新起始页",
  createPage: "创建起始页",
  pageLabel: "起始页",
  showLess: "收起",
  showAll: "显示完整简介",
  introGoalHint: (newHint) =>
    `选择目标会新建一个对话，并预先写好请求。${newHint}`,
  newHint: "如需空白对话，请使用+。",
});
