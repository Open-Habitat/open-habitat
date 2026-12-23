import { locale } from "../../../i18n";
import { conversationModelDetailsText } from "../../conversationModelDetails";

export default locale("zh-CN", conversationModelDetailsText, {
  label: "对话的模型和推理强度",
  model: "模型",
  signIn: "登录方式",
  others: "使用同一登录的还有",
  unknown: "未知",
  thinking: "推理强度",
  levels: (model, levels) => `${model}支持以下推理强度：${levels}。`,
  chosenBefore: "在浏览器中，需在发送对话的第一条消息之前选择模型和推理强度。",
});
