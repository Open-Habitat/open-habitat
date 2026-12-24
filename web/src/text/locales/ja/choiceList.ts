import { locale } from "../../../i18n";
import { choiceListText } from "../../choiceList";

export default locale("ja", choiceListText, {
  git: {
    modified: "変更",
    added: "追加",
    deleted: "削除",
    renamed: "名前変更",
    untracked: "新規、バージョン管理の対象外",
    conflict: "競合",
  },
  marked: "（選択済み）",
  terminalOnly: "エージェントのターミナル専用",
  folderOpen: "（開いています）",
  folderClosed: "（閉じています）",
  changedBeneath: (n) => `変更されたファイル${n}個`,
});
