import { locale } from "../../../i18n";
import { conversationArchiveText } from "../../conversationArchive";

export default locale("zh-TW", conversationArchiveText, {
  foot: {
    archived: (at) => `封存於${at}。可以閱讀；如要繼續，請先還原。`,
    archivedUndated: "已封存。可以閱讀；如要繼續，請先還原。",
    restore: "還原",
  },
});
