import { locale } from "../../../i18n";
import { agentNoticeText } from "../../agentNotice";

export default locale("zh-TW", agentNoticeText, {
  label: "代理的通知",
  close: "關閉通知",
  notPersisted: "此通知未儲存到歷史記錄。",
  persistenceUnknown: "無法確認此通知是否已儲存到歷史記錄。",
  temporary: "此通知是臨時的。",
});
