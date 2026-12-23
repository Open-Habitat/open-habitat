import { locale } from "../../../i18n";
import { commandRunText } from "../../commandRun";

export default locale("zh-TW", commandRunText, {
  label: "你 · 指令",
  stopping: "正在停止…",
  held: "正在等待代理啟動",
  running: (time) => (time ? `已執行${time}` : "正在執行"),
  cancelled: "已停止",
  exitCode: (code) => `退出程式碼${code}`,
  done: "完成",
  failed: "失敗",
  notStarted: "未執行",
  unknown: "結果未知",
  notStartedNote: "指令沒有執行，以後也不會執行。",
  uncertainNote: "在得到結果之前，連線中斷或代理已結束。指令不會再次執行。",
  waitingOutput: "正在等待輸出…",
  noOutput: "（無輸出）",
});
