import { locale } from "../../../i18n";
import { quietRailText } from "../../quietRail";

export default locale("zh-CN", quietRailText, {
  title: "闲置",
  empty: "无",
  fold: "折叠“闲置”",
  unfold: "显示“闲置”",
  menu: "筛选和排序“闲置”",
  order: "排序",
  sorts: { newest: "最新", workspace: "工作区", name: "名称" },
  pills: "打开单个工作区",
  pill: (name, count) => `打开“闲置”：仅${name}（${count}）`,
});
