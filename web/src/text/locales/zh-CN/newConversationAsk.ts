import { locale } from "../../../i18n";
import { newConversationAskText } from "../../newConversationAsk";

export default locale("zh-CN", newConversationAskText, {
  refused: (reason) => `请求未发送：${reason}`,
  uncertain: "无法确定请求的结果。请查看对话列表；请求不会自动重新发送。",
  sending: "正在发送请求。",
});
