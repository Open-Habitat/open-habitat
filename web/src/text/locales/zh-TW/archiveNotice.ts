import { locale } from "../../../i18n";
import { archiveNoticeText } from "../../archiveNotice";

export default locale("zh-TW", archiveNoticeText, {
  archived: "已封存",
  restore: "恢復",
  hideOthers: "隱藏其他通知",
  showOthers: (n) => `顯示其他通知（${n}）`,
  hide: "隱藏",
  close: "關閉通知",
  helpersWorking: (names) =>
    `仍有一回合工作正在進行（${names}）；其報告不會喚醒已封存的對話。`,
  helpersWent: (names) => `協助代理${names}也已一併封存`,
  readingHelpers: "正在讀取協助代理…",
  helpersUnread: "無法讀取協助代理的狀態",
  helpersPartial: "無法讀取部分協助代理的狀態",
  checking: "收到回應前連線已中斷，正在檢查…",
  restoredElsewhere: "已在另一個分頁中恢復",
});
