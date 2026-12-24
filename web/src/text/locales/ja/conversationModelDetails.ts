import { locale } from "../../../i18n";
import { conversationModelDetailsText } from "../../conversationModelDetails";

export default locale("ja", conversationModelDetailsText, {
  label: "会話のモデルと思考レベル",
  model: "モデル",
  signIn: "サインイン",
  others: "同じサインインで使えるほかのモデル",
  unknown: "不明",
  thinking: "思考レベル",
  levels: (model, levels) => `${model}で選べる思考レベル：${levels}。`,
  chosenBefore:
    "ブラウザでは、モデルと思考レベルは会話の最初のメッセージより前に選びます。",
});
