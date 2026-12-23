import { locale } from "../../../i18n";
import { scheduledWakeText } from "../../scheduledWake";

export default locale("zh-TW", scheduledWakeText, {
  weekdays: ["週日", "週一", "週二", "週三", "週四", "週五", "週六"],
  full: (weekday, date, time) => `${date}（${weekday}）${time}`,
  waitsWake: (at) => `等待定時喚醒：${at}`,
  bar: (at) => `定時喚醒：${at}`,
  setByAgent: "由代理設定",
  title: "定時喚醒",
  close: "關閉定時喚醒",
  chip: (at, n) => `下次喚醒：${at}，共${n}次`,
  extra: (n) => `+${n}`,
  cancelShort: "取消",
  cancelAt: (at) => `取消${at}的喚醒`,
  more: (n) => `之後還有${n}次喚醒`,
  change: "變更時間…",
  cancel: "取消喚醒",
  newTime: "新的喚醒時間",
  save: "儲存",
  keep: "不變更",
  pastTime: "請選擇將來的時間。",
  changeFailed: "無法變更喚醒。請重新讀取目前情況。",
  habitat: "Open Habitat",
  fired: (at, set) =>
    `於${at}喚醒了代理。${set ? `此次喚醒由代理於${set}設定。` : ""}`,
  firedLate: (at, woke) =>
    `直到${woke}才喚醒代理，而原定喚醒時間為${at}：當時伺服器或Habitat未執行。`,
  moved: (from, to) => `你變更了喚醒時間：${from} → ${to}。`,
  cancelled: (n) =>
    n === 1
      ? "已隨你的訊息告知代理，一次喚醒已取消："
      : `已隨你的訊息告知代理，${n}次喚醒已取消：`,
  cancelReason: {
    person: (at) => `${at}，由你取消`,
    archived: (at) => `${at}，封存時取消`,
  },
  noticeDetail: (at, n) => (n === 1 ? `已取消${at}的喚醒` : `已取消${n}次喚醒`),
});
