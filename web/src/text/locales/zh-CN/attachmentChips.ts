import { locale } from "../../../i18n";
import { attachmentChipsText } from "../../attachmentChips";

export default locale("zh-CN", attachmentChipsText, {
  attachment: "附件",
  overLimit: "超出此消息的附件限制",
  waiting: "等待保存",
  saving: "正在保存",
  saved: "已保存",
  failed: "上传中断",
  cancel: (name) => `取消添加附件${name}`,
  attachments: "附件",
  open: (name) => `打开附件${name}`,
  remove: (name) => `移除附件${name}`,
});
