import { locale } from "../../../i18n";
import { agentTurnText } from "../../agentTurn";

export default locale("zh-TW", agentTurnText, {
  thinkingHidden: "思考過程 · 已隱藏",
  thinkingNow: "思考中",
  thinking: "思考過程",
  thinkingTitled: (title) => `思考過程 · ${title}`,
  thoughts: (n) => `${n}段思考`,
  tools: (n) => `${n}個工具`,
  work: "工作過程",
  failures: (n) => `${n}個失敗`,
  hideWork: "隱藏工作過程",
  showWork: "顯示工作過程",
  agentWorking: "代理工作中",
  workerWorking: "工作代理執行任務中",
  stopped: "你已停止",
  stoppedNeutral: "回合已停止",
  stoppedRestart: "因伺服器重新啟動而中斷",
  seconds: (s) => `${s}秒`,
  minutesSeconds: (m, s) => `${m}分${s}秒`,
  hoursMinutes: (h, m) => `${h}小時${m}分`,
});
