import { locale } from "../../../i18n";
import { outputBoxText } from "../../outputBox";

export default locale("zh-TW", outputBoxText, {
  copyOutput: "複製輸出",
  lines: (n) => `${n}行`,
  hiddenLines: (n) => `中間還有${n}行 · 顯示全部`,
  actions: "輸出的操作",
  copied: "已複製輸出",
  view: "檢視",
  edges: "開頭和結尾",
  scroll: "可捲動的視窗",
  all: "所有行",
  go: "前往",
  top: "移至開頭",
  bottom: "移至結尾",
  noWrap: "長行不換行",
  wrap: "長行自動換行",
  window: "在獨立視窗中開啟",
  output: "輸出",
  copy: "複製",
  close: "關閉",
});
