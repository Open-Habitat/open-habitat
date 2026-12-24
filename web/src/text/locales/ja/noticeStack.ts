import { formatNumber, locale } from "../../../i18n";
import { noticeStackText } from "../../noticeStack";

export default locale("ja", noticeStackText, {
  more: (n) => `ほか${formatNumber(n)}件のお知らせを表示`,
  less: "表示を減らす",
});
