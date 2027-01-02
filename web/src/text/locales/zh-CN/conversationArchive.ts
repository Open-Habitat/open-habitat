import { locale } from "../../../i18n";
import { conversationArchiveText } from "../../conversationArchive";

export default locale("zh-CN", conversationArchiveText, {
  foot: {
    archived: (at) => `归档于${at}。你可以阅读；如需继续，请先恢复。`,
    archivedUndated: "已归档。你可以阅读；如需继续，请先恢复。",
    continued: (at, title) => `归档于${at}。工作已在“${title}”继续。`,
    continuedUndated: (title) => `已归档。工作已在“${title}”继续。`,
    restore: "恢复",
    open: "打开接续的对话",
  },
});
