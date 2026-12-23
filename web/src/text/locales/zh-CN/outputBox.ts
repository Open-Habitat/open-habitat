import { locale } from "../../../i18n";
import { outputBoxText } from "../../outputBox";

export default locale("zh-CN", outputBoxText, {
  copyOutput: "复制输出",
  lines: (n) => `${n}行`,
  hiddenLines: (n) => `中间还有${n}行 · 全部显示`,
  actions: "输出操作",
  copied: "已复制输出",
  view: "视图",
  edges: "开头和结尾",
  scroll: "滚动窗口",
  all: "所有行",
  go: "跳转",
  top: "到开头",
  bottom: "到结尾",
  noWrap: "长行不换行",
  wrap: "长行自动换行",
  window: "在单独的窗口中打开",
  output: "输出",
  copy: "复制",
  close: "关闭",
});
