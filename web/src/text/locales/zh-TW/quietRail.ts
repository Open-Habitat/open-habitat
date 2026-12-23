import { locale } from "../../../i18n";
import { quietRailText } from "../../quietRail";

export default locale("zh-TW", quietRailText, {
  title: "閒置",
  empty: "無",
  fold: "收合「閒置」",
  unfold: "顯示「閒置」",
  menu: "篩選和排序「閒置」",
  order: "排序",
  sorts: { newest: "最新", workspace: "工作區", name: "名稱" },
  pills: "開啟單一工作區",
  pill: (name, count) => `開啟「閒置」：只顯示${name}（${count}）`,
});
