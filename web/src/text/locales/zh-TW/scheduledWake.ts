import { locale } from "../../../i18n";
import { scheduledWakeText } from "../../scheduledWake";

export default locale("zh-TW", scheduledWakeText, {
  weekdays: ["週日", "週一", "週二", "週三", "週四", "週五", "週六"],
  full: (weekday, date, time) => `${date}（${weekday}）${time}`,
  waitsWake: (at) => `等待喚醒：${at}`,
  bar: (at) => `喚醒時間：${at}`,
  setByAgent: "由代理設定",
  title: "預定喚醒",
  close: "關閉預定喚醒",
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
  pastTime: "請選擇未來的時間。",
  changeFailed: "無法變更喚醒時間。請重新讀取目前的狀態。",
  habitat: "Open Habitat",
  fired: (at, set) =>
    `已在${at}喚醒代理。${set ? `這次喚醒是代理在${set}設定的。` : ""}`,
  firedLate: (at, woke) =>
    `到${woke}才喚醒代理，原本設定的時間是${at}：當時伺服器或Habitat沒有在執行。`,
  moved: (from, to) => `你變更了喚醒時間：${from} → ${to}。`,
  cancelled: (n) =>
    n === 1
      ? "已隨你的訊息告知代理，有一次喚醒已取消："
      : `已隨你的訊息告知代理，有${n}次喚醒已取消：`,
  cancelReason: {
    person: (at) => `${at}，由你取消`,
    archived: (at) => `${at}，封存時取消`,
  },
  noticeDetail: (at, n) => (n === 1 ? `已取消${at}的喚醒` : `已取消${n}次喚醒`),
});
