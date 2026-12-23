import { locale } from "../../../i18n";
import { accountProfileOnboardingText } from "../../accountProfileOnboarding";

export default locale("zh-CN", accountProfileOnboardingText, {
  title: "补全账号信息",
  intro:
    "GitHub没有提供全部信息。此电子邮箱也会作为你的Git提交作者信息的建议值。",
  name: "姓名",
  email: "电子邮箱",
  saveFailed: "无法保存信息。请检查后重试。",
  saving: "正在保存…",
  continue: "继续",
  skip: "不填写，继续",
});
