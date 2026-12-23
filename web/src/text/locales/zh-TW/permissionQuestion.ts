import { locale } from "../../../i18n";
import { permissionQuestionText } from "../../permissionQuestion";

export default locale("zh-TW", permissionQuestionText, {
  asks: "代理請求你允許",
  onAccount: (provider, address) => `使用${provider}帳號${address}`,
  allow: "允許",
  deny: "不允許",
  stop: "停止代理",
  technical: "技術呼叫內容",
  waiting: "代理正在等待你允許",
  headerWaiting: "等待你允許",
  allowed: "你已允許",
  denied: "你未允許",
  unavailable: "你無法在這個畫面回答。",
});
