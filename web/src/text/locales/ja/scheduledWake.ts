import { locale } from "../../../i18n";
import { scheduledWakeText } from "../../scheduledWake";

export default locale("ja", scheduledWakeText, {
  weekdays: ["日", "月", "火", "水", "木", "金", "土"],
  full: (weekday, date, time) => `${date}（${weekday}）${time}`,
  waitsWake: (at) => `${at}の再開を待っています`,
  bar: (at) => `再開予定 ${at}`,
  setByAgent: "エージェントが設定",
  title: "再開予定",
  close: "再開予定を閉じる",
  chip: (at, n) => `次の再開予定は${at}、全部で${n}件`,
  extra: (n) => `+${n}`,
  cancelShort: "キャンセル",
  cancelAt: (at) => `${at}の再開予定をキャンセル`,
  more: (n) => `あとにもう${n}件`,
  change: "時刻を変更…",
  cancel: "再開予定をキャンセル",
  newTime: "新しい再開時刻",
  save: "保存",
  keep: "変更しない",
  pastTime: "これから先の時刻を選んでください。",
  changeFailed:
    "再開予定を変更できませんでした。最新の状態を確認してください。",
  habitat: "Open Habitat",
  fired: (at, set) =>
    `が${at}にエージェントの作業を再開させました。${set ? `エージェントがこの予定を設定したのは${set}です。` : ""}`,
  firedLate: (at, woke) =>
    `がエージェントの作業を再開させたのは${woke}でした。予定は${at}でしたが、サーバーまたはHabitatが動いていませんでした。`,
  moved: (from, to) => `自分で再開予定を変更しました：${from} → ${to}。`,
  cancelled: (n) =>
    n === 1
      ? "再開予定がキャンセルされたことを、メッセージと一緒にエージェントに伝えました："
      : `再開予定${n}件がキャンセルされたことを、メッセージと一緒にエージェントに伝えました：`,
  cancelReason: {
    person: (at) => `${at}、自分でキャンセル`,
    archived: (at) => `${at}、アーカイブ時にキャンセル`,
  },
  noticeDetail: (at, n) =>
    n === 1
      ? `${at}の再開予定をキャンセルしました`
      : `再開予定${n}件をキャンセルしました`,
});
