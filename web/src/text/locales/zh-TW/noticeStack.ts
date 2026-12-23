import { formatNumber, locale } from "../../../i18n";
import { noticeStackText } from "../../noticeStack";

export default locale("zh-TW", noticeStackText, {
  more: (n) => `顯示另外${formatNumber(n)}條通知`,
  less: "收起",
});
