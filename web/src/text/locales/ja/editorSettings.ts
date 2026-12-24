import { locale } from "../../../i18n";
import { editorSettingsText } from "../../editorSettings";

export default locale("ja", editorSettingsText, {
  label: "ワークスペースのエディター",
  phone: "スマートフォンでは常にCodeMirror 6を使います。",
  notInstalled:
    "このサーバーには利用できるVS Codeが設定されていません。CodeMirror 6は使えます。",
  builtinExtensions:
    "管理者の設定により、次にVS Codeを起動すると組み込みの拡張機能だけが読み込まれます。自分で追加した拡張機能は残ります。",
  desktop: "デスクトップで使うエディター",
  error:
    "設定を確認できませんでした。もう一度試す前に、保存済みの選択を読み込み直してください。",
  reload: "保存済みの選択を読み込む",
});
