import { locale } from "../../../i18n";
import { conversationWeightText } from "../../conversationWeight";

export default locale("zh-CN", conversationWeightText, {
  nearTitle: "此对话的数据量正在变大",
  near: (size) =>
    `此对话已有${size}，主要来自图片。超过512 MB后，较早的消息会加载缓慢，智能体也需要更长时间才能唤醒。`,
  nearShort: (size) => `此对话已有${size}。超过512 MB后会变慢。`,
  heavyTitle: "此对话的数据量非常大",
  heavy: (size) =>
    `此对话有${size}，因此打开时先显示最新消息，较早的消息加载缓慢，智能体也需要更长时间才能唤醒。请在新对话中继续；此对话仍可阅读，也可以归档。`,
  heavyShort: (size) => `${size}：较早的消息加载缓慢。请在新对话中继续。`,
  newConversation: "新建对话",
  dismiss: "知道了",
});
