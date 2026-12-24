import { locale } from "../../../i18n";
import { heldMessagesText } from "../../heldMessages";

export default locale("zh-CN", heldMessagesText, {
  notSent: "消息未发送。文本已放回输入框。",
  rejected: "智能体拒绝了消息。文本已放回输入框。",
  undelivered:
    "智能体没有收到消息：消息在传送给智能体时中断。文本和附件已放回输入框。大型附件可能传送时间过长；如果是这样，请减少每次发送的数量。",
  notDelivered: "消息未发出。它已放回输入框。",
  manyNotDelivered: "消息均未发出。它们已放回输入框。",
  alreadyTaken: "智能体已经接收了该消息。",
  stopNotDone: "未能停止这条等待中的消息。",
  stopLeft: "离开对话前，停止请求未发出。",
  stopUncertain:
    "无法确定是否已停止。在服务器确认之前，消息会继续保留在队列中。",
  restartFailed: "未能重新启动智能体。你的消息已妥善保留。",
});
