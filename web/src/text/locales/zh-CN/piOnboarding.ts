import { locale } from "../../../i18n";
import { piOnboardingText } from "../../piOnboarding";

export default locale("zh-CN", piOnboardingText, {
  eyebrow: "入门设置",
  title: "登录AI服务",
  fetching: "正在获取选项…",
  paused: "管理员已暂停本次登录可用的所有AI服务。请联系管理员开放其中一项。",
  noChoices: "没有为本次登录设置适用的AI服务。请联系管理员检查服务设置。",
  rulesUnavailable: "无法检查AI服务的使用限制。请重试或联系管理员。",
  back: "返回",
  backToRepos: "返回选择代码仓库",
  abort: "停止入门设置并退出登录",
});
