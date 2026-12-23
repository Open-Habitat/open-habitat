import { formatNumber, locale } from "../../../i18n";
import { noticeStackText } from "../../noticeStack";

export default locale("zh-TW", noticeStackText, {
  more: (n) => `再顯示${formatNumber(n)}則通知`,
  less: "顯示較少",
});
