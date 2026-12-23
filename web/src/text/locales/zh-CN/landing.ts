import { locale } from "../../../i18n";
import { landingText } from "../../landing";

export default locale("zh-CN", landingText, {
  connecting: "正在连接服务器…",
  greeting: (name) => `${name}，你好。正在获取你的工作区…`,
  slow: "连接时间比平时长。仍在等待；你可以让此页面保持打开。",
  failedTitle: "无法连接",
  failedDetail: "暂时无法显示你的工作区。这并不意味着它们已丢失。",
  answerTitle: "无法读取你的工作区",
  answerDetail: "问题不在你的网络连接。如果问题持续存在，请告知服务器管理员。",
  identityTitle: "无法确认你的登录状态",
  identityDetail:
    "此页面无法确认应显示谁的工作区，因此没有显示任何内容。如果另一个标签页使用不同的账号登录，就可能出现这种情况。",
  offline: "你的设备报告它处于离线状态。",
  waiting: "正在等待你的设备重新联网。",
  stopped: "已停止自动重试。你可以自行重试。",
  countdown: (seconds) => `${seconds}秒后重试`,
  trying: "正在重试…",
  signIn: "重新登录",
  retry: "立即重试",
});
