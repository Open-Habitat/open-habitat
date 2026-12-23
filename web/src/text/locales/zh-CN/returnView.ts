import { locale } from "../../../i18n";
import { returnViewText } from "../../returnView";

export default locale("zh-CN", returnViewText, {
  inTerminal: "正在终端中运行",
  processRunning: "进程正在运行",
  historyUnchecked: "无法检查历史记录",
  historyUnreadable: "历史记录不可读",
  new: "新",
  readOnly: "只读",
  heading: "从上次停下的地方继续",
  intro:
    "关闭浏览器窗口不会停止正在运行的智能体。打开对话会显示其历史记录，但不会启动智能体。能否控制浏览器会话取决于其当前状态。",
  waitingForYou: "等待你回应",
  running: "正在运行",
  conversations: "对话",
  otherConversations: "其他对话",
  emptyWorkspace: "此工作区还没有对话。",
  empty: "还没有可显示的对话。请在左侧选择工作区。",
});
