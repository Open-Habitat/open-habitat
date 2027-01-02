import { locale } from "../../../i18n";
import { conversationArchiveText } from "../../conversationArchive";

export default locale("zh-TW", conversationArchiveText, {
  foot: {
    archived: (at) => `封存於${at}。可以閱讀；如要繼續，請先還原。`,
    archivedUndated: "已封存。可以閱讀；如要繼續，請先還原。",
    continued: (at, title) => `封存於${at}。工作已在「${title}」繼續。`,
    continuedUndated: (title) => `已封存。工作已在「${title}」繼續。`,
    restore: "還原",
    open: "開啟續接的對話",
  },
});
