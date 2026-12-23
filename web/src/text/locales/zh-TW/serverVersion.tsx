import { locale } from "../../../i18n";
import { serverVersionText } from "../../serverVersion";

export default locale("zh-TW", serverVersionText, {
  missing: "未收到",
  older: "此分頁執行的是較舊的版本。",
  reload: "重新載入",
  current: "此分頁是最新版本。",
  unchecked: "尚未檢查此分頁的版本。",
  version: "版本",
  desc: "伺服器目前執行的版本。",
  line: (version) => <>伺服器版本：{version}</>,
});
