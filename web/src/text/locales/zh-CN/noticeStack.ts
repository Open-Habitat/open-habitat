import { formatNumber, locale } from "../../../i18n";
import { noticeStackText } from "../../noticeStack";

export default locale("zh-CN", noticeStackText, {
  more: (n) => `显示另外${formatNumber(n)}条通知`,
  less: "收起",
});
