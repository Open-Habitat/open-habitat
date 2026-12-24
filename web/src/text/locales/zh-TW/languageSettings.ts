import { locale } from "../../../i18n";
import { languageSettingsText } from "../../languageSettings";

export default locale("zh-TW", languageSettingsText, {
  label: "語言",
  desc: "介面語言。套用於你的所有裝置。「跟隨系統」會先採用伺服器的預設語言，其次是瀏覽器的語言。",
  system: "跟隨系統",
  systemNote: "先採用伺服器的預設語言，其次是瀏覽器的語言。",
  serverSystemNote: "依各瀏覽器的語言而定。",
  notes: {
    fi: "芬蘭文介面。",
    "en-US": "美式英文拼字和數字格式。",
    "en-GB": "英式英文拼字和數字格式。",
    "zh-CN": "簡體中文。",
    "zh-TW": "繁體中文，台灣用語。",
    ja: "日文介面。",
  },
  beta: (note) => `${note}Beta：由AI撰寫初稿，母語人士審校中。`,
  error: "無法確認語言選擇。請先重新讀取已儲存的選擇，再重試。",
  reload: "讀取已儲存的選擇",
  serverLabel: "預設語言",
  serverDesc:
    "尚未自行選擇語言的使用者，以及登入頁面所使用的語言。「跟隨系統」會依各瀏覽器的語言而定。",
  serverError: "無法儲存預設語言。請再試一次。",
});
