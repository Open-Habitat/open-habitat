import { locale } from "../../../i18n";
import { settingsSearchText } from "../../settingsSearch";

export default locale("ja", settingsSearchText, {
  summary: (n) => (n === 0 ? "一致なし" : `${n}件一致`),
  search: "設定を検索",
  clear: "検索をクリア",
  none: (query) => (
    <>
      <b>「{query}」</b>に一致するものはありません。別の言葉で検索してください。
    </>
  ),
  results: "検索結果",
  matched: (synonym) => <>一致：{synonym}</>,
  settings: "設定",
  administration: "サーバー管理",
  administrationShort: "管理",
});
