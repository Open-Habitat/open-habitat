import { locale } from "../../../i18n";
import { editorSaveNoticeText } from "../../editorSaveNotice";

export default locale("zh-CN", editorSaveNoticeText, {
  saved: "已保存",
  undo: "撤销",
  undone: (file) => `已撤销保存：${file}已恢复原状。`,
  changedSince: "文件在保存后又有更改，因此未撤销保存。",
  undoUnknown: "无法确定撤销是否成功。请打开文件进行检查。",
  undoFailed: "未能撤销保存。",
});
