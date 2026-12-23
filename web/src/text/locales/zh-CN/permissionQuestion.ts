import { locale } from "../../../i18n";
import { permissionQuestionText } from "../../permissionQuestion";

export default locale("zh-CN", permissionQuestionText, {
  asks: "智能体请求权限",
  onAccount: (provider, address) => `使用${provider}账号${address}`,
  allow: "允许",
  deny: "不允许",
  stop: "停止智能体",
  technical: "技术调用",
  waiting: "智能体正在等待你的许可",
  headerWaiting: "等待你的许可",
  allowed: "你已允许",
  denied: "你未允许",
  unavailable: "无法在此视图中回答。",
});
