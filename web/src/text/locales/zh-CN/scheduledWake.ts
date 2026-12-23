import { locale } from "../../../i18n";
import { scheduledWakeText } from "../../scheduledWake";

export default locale("zh-CN", scheduledWakeText, {
  weekdays: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
  full: (weekday, date, time) => `${date}（${weekday}）${time}`,
  waitsWake: (at) => `等待定时唤醒：${at}`,
  bar: (at) => `定时唤醒：${at}`,
  setByAgent: "由智能体设置",
  title: "定时唤醒",
  close: "关闭定时唤醒",
  chip: (at, n) => `下次唤醒：${at}，共${n}次`,
  extra: (n) => `+${n}`,
  cancelShort: "取消",
  cancelAt: (at) => `取消${at}的唤醒`,
  more: (n) => `之后还有${n}次唤醒`,
  change: "更改时间…",
  cancel: "取消唤醒",
  newTime: "新的唤醒时间",
  save: "保存",
  keep: "不更改",
  pastTime: "请选择将来的时间。",
  changeFailed: "无法更改唤醒。请重新读取当前情况。",
  habitat: "Open Habitat",
  fired: (at, set) =>
    `于${at}唤醒了智能体。${set ? `此次唤醒由智能体于${set}设置。` : ""}`,
  firedLate: (at, woke) =>
    `直到${woke}才唤醒智能体，而原定唤醒时间为${at}：当时服务器或Habitat未运行。`,
  moved: (from, to) => `你更改了唤醒时间：${from} → ${to}。`,
  cancelled: (n) =>
    n === 1
      ? "已随你的消息告知智能体，一次唤醒已取消："
      : `已随你的消息告知智能体，${n}次唤醒已取消：`,
  cancelReason: {
    person: (at) => `${at}，由你取消`,
    archived: (at) => `${at}，归档时取消`,
  },
  noticeDetail: (at, n) => (n === 1 ? `已取消${at}的唤醒` : `已取消${n}次唤醒`),
});
