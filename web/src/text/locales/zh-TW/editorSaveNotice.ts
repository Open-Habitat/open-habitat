import { locale } from "../../../i18n";
import { editorSaveNoticeText } from "../../editorSaveNotice";

export default locale("zh-TW", editorSaveNoticeText, {
  saved: "已儲存",
  undo: "撤銷",
  undone: (file) => `已撤銷儲存：${file}已恢復原狀。`,
  changedSince: "檔案在儲存後又有變更，因此未撤銷儲存。",
  undoUnknown: "無法確定撤銷是否成功。請開啟檔案進行檢查。",
  undoFailed: "未能撤銷儲存。",
});
