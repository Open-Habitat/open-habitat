import { locale } from "../../../i18n";
import { agentNoticeText } from "../../agentNotice";

export default locale("zh-CN", agentNoticeText, {
  label: "智能体的通知",
  close: "关闭通知",
  notPersisted: "此通知未保存到历史记录。",
  persistenceUnknown: "无法确认此通知是否已保存到历史记录。",
  temporary: "此通知是临时的。",
});
