import { locale } from "../../../i18n";
import { outputBoxText } from "../../outputBox";

export default locale("ja", outputBoxText, {
  copyOutput: "出力をコピー",
  lines: (n) => `${n}行`,
  hiddenLines: (n) => `途中の${n}行を省略 · すべて表示`,
  actions: "出力の操作",
  copied: "出力をコピーしました",
  view: "表示",
  edges: "先頭と末尾",
  scroll: "スクロール表示",
  all: "すべての行",
  go: "移動",
  top: "先頭へ",
  bottom: "末尾へ",
  noWrap: "長い行を折り返さない",
  wrap: "長い行を折り返す",
  window: "別ウィンドウで開く",
  output: "出力",
  copy: "コピー",
  close: "閉じる",
});
