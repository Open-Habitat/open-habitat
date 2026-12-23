import { locale } from "../../../i18n";
import { settingsSearchText } from "../../settingsSearch";

export default locale("zh-TW", settingsSearchText, {
  summary: (n) => (n === 0 ? "沒有匹配的結果" : `${n}個匹配結果`),
  search: "搜尋設定",
  clear: "清除搜尋",
  none: (query) => (
    <>
      沒有與<b>「{query}」</b>匹配的結果。請換一個詞試試。
    </>
  ),
  results: "搜尋結果",
  matched: (synonym) => <>匹配：{synonym}</>,
  settings: "設定",
  administration: "伺服器管理",
  administrationShort: "管理",
});
