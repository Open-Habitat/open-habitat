import { locale } from "../../../i18n";
import { choiceListText } from "../../choiceList";

export default locale("zh-CN", choiceListText, {
  git: {
    modified: "已修改",
    added: "已添加",
    deleted: "已删除",
    renamed: "已重命名",
    untracked: "新文件，未纳入版本控制",
    conflict: "冲突",
  },
  marked: "（已标记）",
  terminalOnly: "仅在智能体的终端中可用",
  folderOpen: "（已展开）",
  folderClosed: "（已收起）",
  changedBeneath: (n) => `${n}个已更改的文件`,
});
