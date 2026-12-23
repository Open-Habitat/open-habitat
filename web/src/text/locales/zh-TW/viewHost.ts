import { locale } from "../../../i18n";
import { viewHostText } from "../../viewHost";

export default locale("zh-TW", viewHostText, {
  files: (count) => `檔案：${count}`,
  conversationFiles: "對話中的檔案",
});
