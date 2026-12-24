import { locale } from "../../../i18n";
import { repoCatalogText } from "../../repoCatalog";

export default locale("ja", repoCatalogText, {
  since: { "0": "すべて", "30": "30日", "90": "3か月", "365": "1年" },
  noPush: "プッシュなし",
  today: (time) => `今日 ${time}`,
  yesterday: "昨日",
  daysAgo: (n) => `${n}日前`,
});
