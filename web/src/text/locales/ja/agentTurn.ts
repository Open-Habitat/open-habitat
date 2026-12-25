import { locale } from "../../../i18n";
import { agentTurnText } from "../../agentTurn";

export default locale("ja", agentTurnText, {
  thinkingHidden: "思考 · 非表示",
  thinkingNow: "考えています",
  thinking: "思考",
  thinkingTitled: (title) => `思考 · ${title}`,
  thoughts: (n) => `思考${n}件`,
  tools: (n) => `ツール${n}件`,
  work: "作業",
  failures: (n) => `${n}件失敗`,
  hideWork: "作業を隠す",
  showWork: "作業を表示",
  agentWorking: "エージェントが作業中",
  workerWorking: "ワーカーが作業中",
  stopped: "自分で停止しました",
  stoppedNeutral: "ターンが停止されました",
  stoppedRestart: "サーバーの再起動で中断しました",
  seconds: (s) => `${s}秒`,
  minutesSeconds: (m, s) => `${m}分${s}秒`,
  hoursMinutes: (h, m) => `${h}時間${m}分`,
});
