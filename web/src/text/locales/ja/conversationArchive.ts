import { locale } from "../../../i18n";
import { conversationArchiveText } from "../../conversationArchive";

export default locale("ja", conversationArchiveText, {
  foot: {
    archived: (at) =>
      `アーカイブ済み（${at}）。内容は読めます。続けるには復元してください。`,
    archivedUndated:
      "アーカイブ済み。内容は読めます。続けるには復元してください。",
    restore: "復元",
  },
});
