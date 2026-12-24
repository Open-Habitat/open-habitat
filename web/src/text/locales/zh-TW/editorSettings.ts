import { locale } from "../../../i18n";
import { editorSettingsText } from "../../editorSettings";

export default locale("zh-TW", editorSettingsText, {
  label: "工作區編輯器",
  phone: "在手機上一律使用CodeMirror 6。",
  notInstalled: "這台伺服器沒有可用的VS Code。你可以使用CodeMirror 6。",
  builtinExtensions:
    "管理員規定下次啟動VS Code時只載入內建擴充功能；你安裝的擴充功能會保留。",
  desktop: "桌面版編輯器",
  error: "無法確認設定。請先重新讀取已儲存的選擇，再重試。",
  reload: "讀取已儲存的選擇",
});
