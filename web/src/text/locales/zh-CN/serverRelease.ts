import { locale } from "../../../i18n";
import { serverReleaseText } from "../../serverRelease";

export default locale("zh-CN", serverReleaseText, {
  title: "服务器新版本",
  update: "服务器更新",
  release: "正式版本",
  prerelease: "预发布版本",
  details: "查看版本详情",
  newer: (tag) => `Open Habitat ${tag}已发布。`,
  bellBody: "查看有哪些变化，以及管理员在升级前需要检查什么。",
  checked: (date) => `检查于${date}`,
  loading: "正在检查版本…",
  current: "检查未发现比服务器当前运行版本更新的版本。",
  unknown: "无法将服务器当前运行的版本与已发布的版本进行比较。",
  unavailable: "无法检查版本。请稍后重试。",
  expired: "版本信息已过期。请重新检查。",
  retry: "重新检查",
  later: "明天提醒我",
  dismiss: "忽略此版本",
  restore: "恢复通知",
  hidden: "此版本的通知已在此浏览器中隐藏。",
  snoozed: (date) => `将于${date}在此浏览器中提醒。`,
  saveError: "无法在此浏览器中保存你的通知偏好。",
  running: "服务器当前运行",
  runningVersion: (version) => `正在运行${version}`,
  predecessor: "升级路径：尚未核实支持的起始版本。",
  preflight: "此通知不会在主机上运行预检，也不代表批准维护。",
  prepare: "准备更新",
  adviceTitle: "准备更新",
  advice:
    "请查看版本说明，了解支持的起始版本。在商定任何停机时间之前，请让主机管理员通过单独的维护会话检查升级计划。你可能需要先升级到中间版本。",
  advisoryOnly: "此视图不会运行主机检查，也不会安装更新。",
  askNotice: "我该怎么告诉其他人？",
  answerNotice:
    "示例消息：“我们正在计划维护，具体时间将另行通知。请在停机前保存你的工作，因为正在进行的工作可能会中断。”",
  askUnreachable: "如果Habitat打不开怎么办？",
  answerUnreachable:
    "请让主机管理员通过单独的维护会话检查已在进行的升级的状态。不要仅仅因为浏览器没有响应就开始第二次升级。",
  releaseNotes: "此版本的变化（GitHub）",
  instructions: "此版本的升级说明（GitHub）",
  back: "返回版本详情",
  close: "关闭",
});
