import { locale } from "../../../i18n";
import { editorSaveNoticeText } from "../../editorSaveNotice";

export default locale("ja", editorSaveNoticeText, {
  saved: "保存しました",
  undo: "元に戻す",
  undone: (file) => `保存を取り消し、${file}を元の内容に戻しました。`,
  changedSince:
    "保存したあとにファイルが変更されたため、保存を取り消しませんでした。",
  undoUnknown:
    "保存を取り消せたか確認できません。ファイルを開いて確認してください。",
  undoFailed: "保存を取り消せませんでした。",
});
