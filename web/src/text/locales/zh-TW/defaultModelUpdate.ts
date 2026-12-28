import { locale } from "../../../i18n";
import { defaultModelUpdateText } from "../../defaultModelUpdate";

export default locale("zh-TW", defaultModelUpdateText, {
  offer: (model) => `${model} 已可使用。除非你切換，預設模型不會變更。`,
  moved: (from, to) =>
    `Habitat 將它設定的預設模型從 ${from} 更新為 ${to}。思考層級不變。`,
  accept: "切換預設模型",
  undo: "恢復原本的模型",
  dismiss: "關閉通知",
  retry: "無法確認你的選擇。請再試一次。",
});
