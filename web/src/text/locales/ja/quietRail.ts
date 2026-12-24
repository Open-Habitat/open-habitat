import { locale } from "../../../i18n";
import { quietRailText } from "../../quietRail";

export default locale("ja", quietRailText, {
  title: "休止中",
  empty: "なし",
  fold: "「休止中」を折りたたむ",
  unfold: "「休止中」を表示",
  menu: "「休止中」の絞り込みと並べ替え",
  order: "並べ替え",
  sorts: { newest: "新しい順", workspace: "ワークスペース順", name: "名前順" },
  pills: "ワークスペースを1つ開く",
  pill: (name, count) => `「休止中」を開く：${name}のみ（${count}件）`,
});
