import { locale } from "../../../i18n";
import { conversationEventsText } from "../../conversationEvents";

export default locale("zh-CN", conversationEventsText, {
  toolCall: "工具调用",
  called: (tool) => `${tool} · 已调用`,
  toolStates: {
    running: "正在运行",
    succeeded: "已完成",
    failed: "失败",
    cancelled: "已中断",
  },
  toolStateUnknown: "状态未知",
});
