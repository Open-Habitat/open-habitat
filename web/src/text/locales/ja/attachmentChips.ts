import { locale } from "../../../i18n";
import { attachmentChipsText } from "../../attachmentChips";

export default locale("ja", attachmentChipsText, {
  attachment: "添付ファイル",
  overLimit: "このメッセージには入りません",
  waiting: "保存待ち",
  saving: "保存中",
  saved: "保存済み",
  failed: "アップロードが中断しました",
  cancel: (name: string) => `「${name}」の添付をキャンセル`,
  attachments: "添付ファイル",
  open: (name) => `添付ファイル「${name}」を開く`,
  remove: (name) => `添付ファイル「${name}」を外す`,
});
