import { locale } from "../../../i18n";
import { archiveNoticeText } from "../../archiveNotice";

export default locale("zh-CN", archiveNoticeText, {
  archived: "已归档",
  restore: "恢复",
  hideOthers: "隐藏其他通知",
  showOthers: (n) => `显示其他通知（${n}）`,
  hide: "收起",
  close: "关闭通知",
  helpersWorking: (names) =>
    `仍有一轮工作正在进行（${names}）；其报告不会唤醒已归档的对话。`,
  helpersWent: (names) => `协助智能体${names}也已一并归档`,
  readingHelpers: "正在读取协助智能体…",
  helpersUnread: "无法读取协助智能体的状态",
  helpersPartial: "无法读取部分协助智能体的状态",
  checking: "收到回应前连接已中断，正在检查…",
  restoredElsewhere: "已在另一个标签页中恢复",
});
