import { locale } from "../../../i18n";
import { newConversationModelDialogText } from "../../newConversationModelDialog";

export default locale("zh-CN", newConversationModelDialogText, {
  title: "新对话的模型",
  defaultUnavailable:
    "智能体的默认模型不可用。请选择其他模型。默认设置不会更改。",
  cancel: "取消",
  start: "使用此模型开始对话",
});
