import { locale } from "../../../i18n";
import { settingsSearchText } from "../../settingsSearch";

export default locale("zh-TW", settingsSearchText, {
  summary: (n) => (n === 0 ? "沒有符合的結果" : `${n}個符合的結果`),
  search: "搜尋設定",
  clear: "清除搜尋",
  none: (query) => (
    <>
      沒有符合<b>「{query}」</b>的結果。請換個詞試試。
    </>
  ),
  results: "搜尋結果",
  matched: (synonym) => <>符合：{synonym}</>,
  settings: "設定",
  administration: "伺服器管理",
  administrationShort: "管理",
});
