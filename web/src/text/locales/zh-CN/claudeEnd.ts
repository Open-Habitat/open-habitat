import { locale } from "../../../i18n";
import { claudeEndText } from "../../claudeEnd";

export default locale("zh-CN", claudeEndText, {
  bell: "登录 Claude",
  phone: "登录",
  byDay: (day) => `请最迟在 ${day} 重新登录 Claude`,
  byToday: "请于今天重新登录 Claude",
  anyDay: "Claude 登录状态随时可能失效",
  mayHaveEnded: "Claude 登录状态可能已经失效",
  afterDay: "过了这一天，Claude 可能不再响应。",
  afterEnd: "登录失效后，Claude 将不再响应。",
  renew: "重新登录",
  renewed: (day) => `已登录 Claude。请最迟在 ${day} 再次登录。`,
  scheduleTitle: "Claude 登录状态可能影响定时运行",
  scheduleEnded: "Claude 登录已失效",
  scheduleWhen: (name, day) => `${name}（${day}）`,
  scheduleRisk: "Claude 登录可能在这次运行前失效",
  scheduleStopped: "不会启动：Claude 登录已失效",
  scheduleFallback: "Claude 登录失效时会尝试使用备用模型",
});
