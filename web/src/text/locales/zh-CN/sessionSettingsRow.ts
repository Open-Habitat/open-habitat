import { locale } from "../../../i18n";
import { sessionSettingsRowText } from "../../sessionSettingsRow";

export default locale("zh-CN", sessionSettingsRowText, {
  label: "对话设置",
  compacted: (when) => (when ? `对话已压缩（${when}）` : "对话已压缩"),
  summary: "摘要",
  modelChanged: "模型已更改：",
  thinkingChanged: "推理强度已更改：",
});
