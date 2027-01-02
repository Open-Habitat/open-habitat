import { locale } from "../../../i18n";
import { claudeEndText } from "../../claudeEnd";

export default locale("zh-TW", claudeEndText, {
  bell: "登入 Claude",
  phone: "登入",
  byDay: (day) => `請最晚於 ${day} 重新登入 Claude`,
  byToday: "請於今天重新登入 Claude",
  anyDay: "Claude 登入狀態隨時可能失效",
  mayHaveEnded: "Claude 登入狀態可能已經失效",
  afterDay: "過了這一天，Claude 可能不再回應。",
  afterEnd: "登入失效後，Claude 將不再回應。",
  renew: "重新登入",
  renewed: (day) => `已登入 Claude。請最晚於 ${day} 再次登入。`,
  scheduleTitle: "Claude 登入狀態可能影響排程執行",
  scheduleEnded: "Claude 登入已失效",
  scheduleWhen: (name, day) => `${name}（${day}）`,
  scheduleRisk: "Claude 登入可能在這次執行前失效",
  scheduleStopped: "不會啟動：Claude 登入已失效",
  scheduleFallback: "Claude 登入失效時會嘗試使用備用模型",
});
