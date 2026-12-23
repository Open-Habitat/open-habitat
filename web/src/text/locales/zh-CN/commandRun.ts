import { locale } from "../../../i18n";
import { commandRunText } from "../../commandRun";

export default locale("zh-CN", commandRunText, {
  label: "你 · 命令",
  stopping: "正在停止…",
  held: "正在等待智能体启动",
  running: (time) => (time ? `已运行${time}` : "正在运行"),
  cancelled: "已停止",
  exitCode: (code) => `退出代码${code}`,
  done: "完成",
  failed: "失败",
  notStarted: "未运行",
  unknown: "结果未知",
  notStartedNote: "命令没有运行，以后也不会运行。",
  uncertainNote: "在得到结果之前，连接中断或智能体已结束。命令不会再次运行。",
  waitingOutput: "正在等待输出…",
  noOutput: "（无输出）",
});
