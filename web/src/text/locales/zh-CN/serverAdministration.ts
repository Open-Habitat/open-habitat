import { locale } from "../../../i18n";
import { serverAdministrationText } from "../../serverAdministration";

export default locale("zh-CN", serverAdministrationText, {
  lead: "服务器的名称和语言会显示给所有使用者。",
  accessLead: "谁可以登录服务器，以及由谁管理服务器。",
  settingsUnavailable: "无法加载管理设置。",
  reloadData: "重新加载信息",
  serverName: "服务器名称",
  serverNameDesc: "在侧栏中显示给所有人。离开输入框时保存。",
  nameEmpty: "名称不能为空。",
  loading: "正在加载管理设置…",
});
