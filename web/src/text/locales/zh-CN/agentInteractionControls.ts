import { locale } from "../../../i18n";
import { agentInteractionControlsText } from "../../agentInteractionControls";

export default locale("zh-CN", agentInteractionControlsText, {
  controls: "智能体控制",
  noHandler: "尚未连接智能体的控制功能。",
  sendPending: "正在等待发送确认。",
  sendUncertainReason:
    "无法确认上一条消息是否已发送。请先检查状态，再发送新消息。",
  writeFirst: "请先写消息再发送。",
  interruptPending: "正在等待停止确认。",
  interruptUncertainReason: "无法确认是否已停止。请先检查状态，再重试。",
  message: "给智能体的消息",
  send: "发送",
  interrupt: "停止本轮",
  messagePending: "消息正在等待确认。请勿重复发送。",
  messageAccepted: "消息已被接受，但这并不代表其中的要求已执行。",
  rejectedTitle: "消息被拒绝",
  rejectedDetail: "草稿已保留。请先解决导致拒绝的问题，确实需要时再重新发送。",
  uncertainTitle: "无法确认消息是否已发送",
  uncertainDetail:
    "消息可能已被接受。请检查状态；系统不会自动重新发送。草稿已保留。",
  interruptWaiting: "停止请求正在等待确认。",
  interruptAccepted: "停止请求已被接受，但尚未确认本轮是否已结束。",
  interruptRejected: "停止请求被拒绝",
  interruptUncertainTitle: "无法确认是否已停止",
  interruptUncertainDetail: "请先检查状态，再重试。",
});
