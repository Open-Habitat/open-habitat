import { locale } from "../../../i18n";
import { conversationArchiveText } from "../../conversationArchive";

export default locale("ja", conversationArchiveText, {
  foot: {
    archived: (at) =>
      `アーカイブ済み（${at}）。内容は読めます。続けるには復元してください。`,
    archivedUndated:
      "アーカイブ済み。内容は読めます。続けるには復元してください。",
    continued: (at, title) =>
      `アーカイブ済み（${at}）。作業は「${title}」で続きました。`,
    continuedUndated: (title) =>
      `アーカイブ済み。作業は「${title}」で続きました。`,
    restore: "復元",
    open: "続きの会話を開く",
  },
});
