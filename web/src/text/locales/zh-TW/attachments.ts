import { locale } from "../../../i18n";
import { attachmentsText } from "../../attachments";

export default locale("zh-TW", attachmentsText, {
  empty: (name) => `${name}是空檔案，因此未新增為附件。`,
  overLimit: (name, size) =>
    `${name}的大小為${size}，而單個附件最大為20 MB，因此未新增。`,
  quota:
    "附件未儲存：為你的附件預留的1 GB空間已滿。請讓代理移除你不再需要的舊附件。",
  refused: "附件未儲存。請檢查附件大小和可用空間。",
  uncertain: "無法確認附件是否已儲存。請先檢查，再傳送訊息。",
  badReply: "附件的回應無效。",
  unnamed: "附件",
  invalid: "附件無效。",
  unread: "無法載入附件。",
  tooLarge: "附件過大。",
});
