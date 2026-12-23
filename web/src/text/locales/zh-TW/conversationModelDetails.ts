import { locale } from "../../../i18n";
import { conversationModelDetailsText } from "../../conversationModelDetails";

export default locale("zh-TW", conversationModelDetailsText, {
  label: "對話的模型和推理強度",
  model: "模型",
  signIn: "登入方式",
  others: "同一個登入還可以使用",
  unknown: "不明",
  thinking: "推理強度",
  levels: (model, levels) => `${model}支援的推理強度：${levels}。`,
  chosenBefore: "在瀏覽器中，要在傳送對話的第一則訊息前選擇模型和推理強度。",
});
