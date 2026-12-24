import { locale } from "../../../i18n";
import { sessionSettingsRowText } from "../../sessionSettingsRow";

export default locale("ja", sessionSettingsRowText, {
  label: "会話の設定",
  compacted: (when) =>
    when ? `${when}に会話を圧縮しました` : "会話を圧縮しました",
  summary: "要約",
  modelChanged: "モデルの変更：",
  thinkingChanged: "思考レベルの変更：",
});
