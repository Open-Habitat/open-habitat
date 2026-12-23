import { locale } from "../../../i18n";
import { choiceListText } from "../../choiceList";

export default locale("zh-TW", choiceListText, {
  git: {
    modified: "已修改",
    added: "已新增",
    deleted: "已刪除",
    renamed: "已重新命名",
    untracked: "新檔案，未納入版本控制",
    conflict: "衝突",
  },
  marked: "（已標記）",
  terminalOnly: "僅在代理的終端機中可用",
  folderOpen: "（已展開）",
  folderClosed: "（已收起）",
  changedBeneath: (n) => `${n}個已變更的檔案`,
});
