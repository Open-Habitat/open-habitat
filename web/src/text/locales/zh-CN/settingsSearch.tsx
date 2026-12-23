import { locale } from "../../../i18n";
import { settingsSearchText } from "../../settingsSearch";

export default locale("zh-CN", settingsSearchText, {
  summary: (n) => (n === 0 ? "没有匹配的结果" : `${n}个匹配结果`),
  search: "搜索设置",
  clear: "清除搜索",
  none: (query) => (
    <>
      没有与<b>“{query}”</b>匹配的结果。请换一个词试试。
    </>
  ),
  results: "搜索结果",
  matched: (synonym) => <>匹配：{synonym}</>,
  settings: "设置",
  administration: "服务器管理",
  administrationShort: "管理",
});
