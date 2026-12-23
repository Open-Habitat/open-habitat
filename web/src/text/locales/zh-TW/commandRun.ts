import { locale } from "../../../i18n";
import { commandRunText } from "../../commandRun";

export default locale("zh-TW", commandRunText, {
  label: "你 · 指令",
  stopping: "正在停止…",
  held: "正在等待代理啟動",
  running: (time) => (time ? `已執行${time}` : "執行中"),
  cancelled: "已停止",
  exitCode: (code) => `結束代碼${code}`,
  done: "完成",
  failed: "失敗",
  notStarted: "未執行",
  unknown: "結果不明",
  notStartedNote: "指令沒有執行，之後也不會執行。",
  uncertainNote: "還沒取得結果，連線就中斷或代理已結束。指令不會再次執行。",
  waitingOutput: "正在等待輸出…",
  noOutput: "（沒有輸出）",
});
