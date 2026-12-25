import { locale } from "../../../i18n";
import { agentTurnText } from "../../agentTurn";

export default locale("zh-CN", agentTurnText, {
  thinkingHidden: "思考过程 · 已隐藏",
  thinkingNow: "正在思考",
  thinking: "思考过程",
  thinkingTitled: (title) => `思考过程 · ${title}`,
  thoughts: (n) => `${n}段思考`,
  tools: (n) => `${n}个工具`,
  work: "工作过程",
  failures: (n) => `${n}个失败`,
  hideWork: "隐藏工作过程",
  showWork: "显示工作过程",
  agentWorking: "智能体正在工作",
  workerWorking: "工作智能体正在工作",
  stopped: "你已将其停止",
  stoppedNeutral: "回合已停止",
  stoppedRestart: "因服务器重启而中断",
  seconds: (s) => `${s}秒`,
  minutesSeconds: (m, s) => `${m}分${s}秒`,
  hoursMinutes: (h, m) => `${h}小时${m}分`,
});
