import { locale } from "../../../i18n";
import { editorSettingsText } from "../../editorSettings";

export default locale("ja", editorSettingsText, {
  label: "ワークスペースのエディター",
  phone: "スマートフォンでは常にCodeMirror 6を使います。",
  desktop: "デスクトップで使うエディター",
  error:
    "設定を確認できませんでした。もう一度試す前に、保存済みの選択を読み込み直してください。",
  reload: "保存済みの選択を読み込む",
});
