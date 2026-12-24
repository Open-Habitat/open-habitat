import { locale } from "../../../i18n";
import { newConversationModelDialogText } from "../../newConversationModelDialog";

export default locale("ja", newConversationModelDialogText, {
  title: "新しい会話のモデル",
  defaultUnavailable:
    "エージェントの既定のモデルは利用できません。別のモデルを選んでください。既定は変更されません。",
  cancel: "キャンセル",
  start: "選んだモデルで会話を開始",
});
