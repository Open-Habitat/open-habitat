import { locale } from "../../../i18n";
import { languageSettingsText } from "../../languageSettings";

export default locale("zh-TW", languageSettingsText, {
  label: "語言",
  desc: "介面語言。適用於你的所有裝置。「跟隨系統」會優先使用伺服器的預設語言，其次使用瀏覽器的語言。",
  system: "跟隨系統",
  systemNote: "先使用伺服器預設語言，再使用瀏覽器語言。",
  serverSystemNote: "跟隨每個瀏覽器的語言。",
  notes: {
    fi: "芬蘭語介面。",
    "en-US": "美式英語拼寫和數字格式。",
    "en-GB": "英式英語拼寫和數字格式。",
    "zh-TW": "簡體中文。",
  },
  beta: (note) => `${note}Beta：由AI起草，母語者審校尚未完成。`,
  error: "無法確認語言選擇。請先重新讀取已儲存的選擇，再重試。",
  reload: "讀取已儲存的選擇",
  serverLabel: "預設語言",
  serverDesc:
    "用於尚未選擇語言的使用者和登入頁面。「跟隨系統」會使用每個瀏覽器的語言。",
  serverError: "未能儲存預設語言。請重試。",
});
