import { locale } from "../../../i18n";
import { conversationEventsText } from "../../conversationEvents";

export default locale("zh-TW", conversationEventsText, {
  toolCall: "工具呼叫",
  called: (tool) => `${tool} · 已呼叫`,
  toolStates: {
    running: "正在執行",
    succeeded: "已完成",
    failed: "失敗",
    cancelled: "已中斷",
  },
  toolStateUnknown: "狀態未知",
});
