import { locale } from "../../../i18n";
import { codeMirrorEditorText } from "../../codeMirrorEditor";

export default locale("ja", codeMirrorEditorText, {
  phrases: {
    "Fold line": "折りたたむ",
    "Unfold line": "展開",
    "folded code": "折りたたんだコード",
    unfold: "展開",
    "Folded lines": "折りたたんだ行",
    "Unfolded lines": "展開した行",
    to: "〜",
  },
  documentLabel: "ファイルのテキスト",
  pendingLine: "選択待ち",
});
