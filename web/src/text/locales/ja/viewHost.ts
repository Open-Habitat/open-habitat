import { locale } from "../../../i18n";
import { viewHostText } from "../../viewHost";

export default locale("ja", viewHostText, {
  files: (count) => `ファイル：${count}個`,
  conversationFiles: "会話のファイル",
});
