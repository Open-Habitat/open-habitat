import { locale } from "../../../i18n";
import { attachmentChipsText } from "../../attachmentChips";

export default locale("zh-TW", attachmentChipsText, {
  attachment: "附件",
  overLimit: "超出此訊息的附件限制",
  waiting: "等待儲存",
  saving: "正在儲存",
  saved: "已儲存",
  failed: "上傳中斷",
  cancel: (name) => `取消加入附件${name}`,
  attachments: "附件",
  open: (name) => `開啟附件${name}`,
  remove: (name) => `移除附件${name}`,
});
