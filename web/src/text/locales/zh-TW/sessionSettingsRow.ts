import { locale } from "../../../i18n";
import { sessionSettingsRowText } from "../../sessionSettingsRow";

export default locale("zh-TW", sessionSettingsRowText, {
  label: "對話設定",
  compacted: (when) => (when ? `對話已壓縮（${when}）` : "對話已壓縮"),
  summary: "摘要",
  modelChanged: "模型已變更：",
  thinkingChanged: "推理強度已變更：",
});
