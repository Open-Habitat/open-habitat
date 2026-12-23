import { locale } from "../../../i18n";
import { waitReminderText } from "../../waitReminder";

export default locale("zh-TW", waitReminderText, {
  reminded: (count) => `Habitat提醒了代理：有${count}個工作代理無人等待`,
  more: (n) => `以及另外${n}個`,
});
