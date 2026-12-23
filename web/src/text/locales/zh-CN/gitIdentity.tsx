import { locale } from "../../../i18n";
import { gitIdentityText } from "../../gitIdentity";

export default locale("zh-CN", gitIdentityText, {
  readError: "无法检查Git身份。请重试。",
  uncertain: "无法确认保存结果。已重新读取Git设置。",
  retry: "重试",
  label: "Git身份",
  desc: (file) => <>提交的作者信息。保存在全局{file}文件中。</>,
  nameMissing: "缺少姓名",
  emailMissing: "缺少邮箱",
  edit: "编辑Git身份",
  checking: "正在检查Git设置…",
  nameField: "Git中显示的姓名",
  emailField: "Git中显示的邮箱",
  cancel: "取消",
  save: "保存Git身份",
  noSuggestions: "未能从GitHub获取建议。请重试。",
  source: (where) => <>来源：{where}</>,
  continue: "继续选择代码仓库",
  saving: "正在保存…",
  confirm: "确认Git身份",
  globalSetting: "Git的全局设置",
  nameInGit: "Git中显示的姓名",
  emailInGit: "Git中显示的邮箱",
});
