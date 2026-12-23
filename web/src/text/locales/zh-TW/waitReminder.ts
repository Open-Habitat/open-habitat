import { locale } from "../../../i18n";
import { waitReminderText } from "../../waitReminder";

export default locale("zh-TW", waitReminderText, {
  reminded: (count) => `Habitat已提醒代理：有${count}個工作代理沒有人在等待`,
  more: (n) => `另外還有${n}個`,
});
