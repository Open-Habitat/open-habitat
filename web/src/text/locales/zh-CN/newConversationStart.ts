import { locale } from "../../../i18n";
import { newConversationStartText } from "../../newConversationStart";

export default locale("zh-CN", newConversationStartText, {
  unreadable: "无法读取起始页。",
  retry: "重试",
  folded: "起始页",
  close: "关闭",
  starts: (n) => `${n} 种开始方式`,
  goalHint: "选择目标后，请求会填入消息输入框，可在发送前编辑。",
  addGroup: "添加到草稿",
  addTitle: "要添加到消息末尾吗？",
  add: "添加到末尾",
  cancel: "取消",
});
