import { locale } from "../../../i18n";
import { waitReminderText } from "../../waitReminder";

export default locale("ja", waitReminderText, {
  reminded: (count) =>
    `Habitatがエージェントに注意を促しました：完了を待つエージェントがいないワーカーが${count}個あります`,
  more: (n) => `ほか${n}個`,
});
