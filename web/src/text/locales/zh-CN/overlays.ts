import { locale } from "../../../i18n";
import { overlaysText } from "../../overlays";

export default locale("zh-CN", overlaysText, {
  close: "关闭",
  cancel: "取消",
  menuEnd: (label) => `${label}：末尾部分`,
  slow: "正在等待服务器确认，耗时较长…",
  uncertain: "回复在传输途中丢失。正在检查更改是否已保存。",
  nameNotSaved: "无法保存名称。请重试或按Esc。",
  nameEscape: "按Esc保留原来的名称。",
});
