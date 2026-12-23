import { locale } from "../../../i18n";
import { editorSaveNoticeText } from "../../editorSaveNotice";

export default locale("zh-TW", editorSaveNoticeText, {
  saved: "已儲存",
  undo: "復原",
  undone: (file) => `已復原儲存：${file}回到原本的內容。`,
  changedSince: "檔案在儲存之後又有變更，因此沒有復原儲存。",
  undoUnknown: "無法確認是否已復原。請開啟檔案檢查。",
  undoFailed: "無法復原儲存。",
});
