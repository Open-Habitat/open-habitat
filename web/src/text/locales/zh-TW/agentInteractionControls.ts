import { locale } from "../../../i18n";
import { agentInteractionControlsText } from "../../agentInteractionControls";

export default locale("zh-TW", agentInteractionControlsText, {
  controls: "代理控制",
  noHandler: "控制功能尚未連接到代理。",
  sendPending: "正在等待確認訊息已送達。",
  sendUncertainReason:
    "無法確認上一則訊息是否已傳送。請先檢查狀態，再傳送新訊息。",
  writeFirst: "請先輸入訊息再傳送。",
  interruptPending: "正在等待確認停止要求。",
  interruptUncertainReason: "無法確認是否已停止。請先檢查狀態再重試。",
  message: "給代理的訊息",
  send: "傳送",
  interrupt: "停止本回合",
  messagePending: "訊息正在等待確認。請勿重複傳送。",
  messageAccepted: "訊息已被接受，但這不代表已經照著執行。",
  rejectedTitle: "訊息遭到拒絕",
  rejectedDetail: "草稿已保留。請先排除原因，確定要傳送時再重新傳送。",
  uncertainTitle: "無法確認訊息是否已傳送",
  uncertainDetail:
    "訊息可能已被接受。請檢查狀態；系統不會自動重新傳送。草稿已保留。",
  interruptWaiting: "停止要求正在等待確認。",
  interruptAccepted: "停止要求已被接受，但尚未確認本回合是否已結束。",
  interruptRejected: "停止要求遭到拒絕",
  interruptUncertainTitle: "無法確認是否已停止",
  interruptUncertainDetail: "請先檢查狀態再重試。",
});
