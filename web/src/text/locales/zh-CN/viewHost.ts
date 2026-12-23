import { locale } from "../../../i18n";
import { viewHostText } from "../../viewHost";

export default locale("zh-CN", viewHostText, {
  files: (count) => `文件：${count}`,
  conversationFiles: "对话中的文件",
});
