import { locale } from "../../../i18n";
import { teamsSignatureText } from "../../teamsSignature";

export default locale("zh-CN", teamsSignatureText, {
  on: "开启",
  off: "关闭",
  loading: "正在加载 Teams 设置…",
  empty: "智能体无法通过你的任何账号发送 Teams 消息。",
  loadFailed: "无法加载 Teams 设置。",
  saveFailed: "无法确认更改。请重试，或重新打开此页面查看设置。",
});
