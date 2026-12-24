import { locale } from "../../../i18n";
import { editorSettingsText } from "../../editorSettings";

export default locale("zh-CN", editorSettingsText, {
  label: "工作区编辑器",
  phone: "在手机上始终使用CodeMirror 6。",
  notInstalled: "这台服务器没有可用的VS Code。你可以使用CodeMirror 6。",
  builtinExtensions:
    "管理员规定下次启动VS Code时只加载内置扩展；你安装的扩展会保留。",
  desktop: "桌面端编辑器",
  error: "无法确认设置是否已更改。请先重新读取已保存的选择，再重试。",
  reload: "读取已保存的选择",
});
