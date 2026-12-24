import { locale } from "../../../i18n";
import { editorReplaceNoteText } from "../../editorReplaceNote";

export default locale("ja", editorReplaceNoteText, {
  title: "エージェントの変更を置き換えました",
  dismiss: "メモを閉じる",
  savedOwn: (path) => (
    <>
      {path}
      を自分のテキストで保存しました。エージェントによる次の変更は、もうファイルに残っていません：
    </>
  ),
  line: (line) => `${line}行目：`,
  deletion: "（削除）",
  onlyYou:
    "これは自分だけに表示されています。伝えない限り、エージェントは置き換えられたことを知りません。",
  tellAgent: "エージェントに伝える",
});
