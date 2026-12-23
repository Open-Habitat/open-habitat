import { locale } from "../../../i18n";
import { agentInteractionControlsText } from "../../agentInteractionControls";

export default locale("zh-TW", agentInteractionControlsText, {
  controls: "代理控制",
  noHandler: "尚未連線代理的控制功能。",
  sendPending: "正在等待傳送確認。",
  sendUncertainReason:
    "無法確認上一則訊息是否已傳送。請先檢查狀態，再傳送新訊息。",
  writeFirst: "請先寫訊息再傳送。",
  interruptPending: "正在等待停止確認。",
  interruptUncertainReason: "無法確認是否已停止。請先檢查狀態，再重試。",
  message: "給代理的訊息",
  send: "傳送",
  interrupt: "停止本回合",
  messagePending: "訊息正在等待確認。請勿重複傳送。",
  messageAccepted: "訊息已被接受，但這並不代表其中的要求已執行。",
  rejectedTitle: "訊息被拒絕",
  rejectedDetail: "草稿已保留。請先解決導致拒絕的問題，確實需要時再重新傳送。",
  uncertainTitle: "無法確認訊息是否已傳送",
  uncertainDetail:
    "訊息可能已被接受。請檢查狀態；系統不會自動重新傳送。草稿已保留。",
  interruptWaiting: "停止請求正在等待確認。",
  interruptAccepted: "停止請求已被接受，但尚未確認本回合是否已結束。",
  interruptRejected: "停止請求被拒絕",
  interruptUncertainTitle: "無法確認是否已停止",
  interruptUncertainDetail: "請先檢查狀態，再重試。",
});
