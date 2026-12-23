import { locale } from "../../../i18n";
import { spinoffConversationText } from "../../spinoffConversation";

export default locale("zh-CN", spinoffConversationText, {
  prSignedOut:
    "缺少拉取请求的详细信息，因为gh尚未登录GitHub。更改内容仍会显示。",
  prUnavailable: "无法通过gh读取拉取请求的详细信息。更改内容仍会显示。",
});
