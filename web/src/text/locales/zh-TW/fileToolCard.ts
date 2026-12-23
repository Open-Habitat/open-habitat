import { locale } from "../../../i18n";
import { fileToolCardText } from "../../fileToolCard";

export default locale("zh-TW", fileToolCardText, {
  change: (n) => `⋯ 變更${n}`,
  failed: "工具執行失敗。",
  copyContent: "複製內容",
  removed: "已刪除：",
  added: "已新增：",
  copyNewText: "複製新文本",
  copyNewTexts: "複製所有新文本",
  copyDiff: "複製差異",
  lines: (n) => `${n}行`,
  newFile: (n) => `新檔案 · ${n}行`,
});
