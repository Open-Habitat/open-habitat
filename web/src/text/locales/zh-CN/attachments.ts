import { locale } from "../../../i18n";
import { attachmentsText } from "../../attachments";

export default locale("zh-CN", attachmentsText, {
  empty: (name) => `${name}是空文件，因此未添加为附件。`,
  overLimit: (name, size) =>
    `${name}的大小为${size}，而单个附件最大为20 MB，因此未添加。`,
  quota:
    "附件未保存：为你的附件预留的1 GB空间已满。请让智能体移除你不再需要的旧附件。",
  refused: "附件未保存。请检查附件大小和可用空间。",
  uncertain: "无法确认附件是否已保存。请先检查，再发送消息。",
  badReply: "附件的响应无效。",
  unnamed: "附件",
  invalid: "附件无效。",
  unread: "无法加载附件。",
  tooLarge: "附件过大。",
});
