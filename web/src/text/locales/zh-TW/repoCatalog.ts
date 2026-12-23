import { locale } from "../../../i18n";
import { repoCatalogText } from "../../repoCatalog";

export default locale("zh-TW", repoCatalogText, {
  since: { "0": "全部", "30": "30天", "90": "3個月", "365": "1年" },
  noPush: "沒有推送",
  today: (time) => `今天${time}`,
  yesterday: "昨天",
  daysAgo: (n) => `${n}天前`,
});
