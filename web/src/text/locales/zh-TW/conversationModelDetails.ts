import { locale } from "../../../i18n";
import { conversationModelDetailsText } from "../../conversationModelDetails";

export default locale("zh-TW", conversationModelDetailsText, {
  label: "對話的模型和推理強度",
  model: "模型",
  signIn: "登入方式",
  others: "使用同一登入的還有",
  unknown: "未知",
  thinking: "推理強度",
  levels: (model, levels) => `${model}支援以下推理強度：${levels}。`,
  chosenBefore: "在瀏覽器中，需在傳送對話的第一則訊息之前選擇模型和推理強度。",
});
