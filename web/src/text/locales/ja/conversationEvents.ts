import { locale } from "../../../i18n";
import { conversationEventsText } from "../../conversationEvents";

export default locale("ja", conversationEventsText, {
  toolCall: "ツール呼び出し",
  called: (tool) => `${tool} · 呼び出し`,
  toolStates: {
    running: "実行中",
    succeeded: "完了",
    failed: "失敗",
    cancelled: "中断",
  },
  toolStateUnknown: "状態不明",
});
