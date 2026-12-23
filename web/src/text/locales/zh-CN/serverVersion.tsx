import { locale } from "../../../i18n";
import { serverVersionText } from "../../serverVersion";

export default locale("zh-CN", serverVersionText, {
  missing: "未获取到",
  older: "此标签页运行的是旧版本。",
  reload: "重新加载",
  current: "此标签页已是最新版本。",
  unchecked: "尚未检查此标签页的版本。",
  version: "版本",
  desc: "服务器当前运行的版本。",
  line: (version) => <>服务器版本：{version}</>,
});
