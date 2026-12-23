import { locale } from "../../../i18n";
import { newConversationModelDialogText } from "../../newConversationModelDialog";

export default locale("zh-TW", newConversationModelDialogText, {
  title: "新對話的模型",
  defaultUnavailable:
    "無法使用代理的預設模型。請選擇其他模型。預設模型不會變更。",
  cancel: "取消",
  start: "使用這個模型開始對話",
});
