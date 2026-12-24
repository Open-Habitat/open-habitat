import { locale } from "../../../i18n";
import { archiveNoticeText } from "../../archiveNotice";

export default locale("zh-TW", archiveNoticeText, {
  archived: "已封存",
  restore: "還原",
  hideOthers: "隱藏其他通知",
  showOthers: (n) => `顯示其他通知（${n}）`,
  hide: "收合",
  close: "關閉通知",
  helpersWorking: (names) =>
    `還有一輪工作在進行中（${names}）；完成後的回報不會喚醒已封存的對話。`,
  helpersWent: (names) => `協助代理${names}也一併封存`,
  readingHelpers: "正在讀取協助代理…",
  helpersUnread: "無法讀取協助代理的狀態",
  helpersPartial: "無法讀取部分協助代理的狀態",
  checking: "收到回應前連線就中斷了，正在檢查…",
  restoredElsewhere: "已在另一個分頁還原",
});
