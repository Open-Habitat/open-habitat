import { locale } from "../../../i18n";
import { offerPanelText } from "../../offerPanel";

export default locale("zh-CN", offerPanelText, {
  panel: (title) => `文件：${title}`,
  close: "关闭",
  back: (folder) => `返回：${folder}`,
  loading: "正在加载…",
  removed: "文件已被移除。",
  unavailable: "暂时无法获取文件的详细信息。",
  opening: "正在打开…",
  failed:
    "无法打开文件。文件可能已被移除，或者你已退出登录。请从Habitat重新打开。",
  signIn: "请登录以打开文件。",
  signInAction: "使用GitHub登录",
  show: "显示",
  page: "页面",
  source: "源代码和详细信息",
  pageFailed: "无法在此处打开页面。文件的源代码和详细信息如下。",
});
