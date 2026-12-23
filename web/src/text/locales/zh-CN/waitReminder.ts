import { locale } from "../../../i18n";
import { waitReminderText } from "../../waitReminder";

export default locale("zh-CN", waitReminderText, {
  reminded: (count) => `Habitat提醒了智能体：有${count}个工作智能体无人等待`,
  more: (n) => `以及另外${n}个`,
});
