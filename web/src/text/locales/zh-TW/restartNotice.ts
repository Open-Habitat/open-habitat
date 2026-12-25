import { locale } from "../../../i18n";
import { restartNoticeText } from "../../restartNotice";

export default locale("zh-TW", restartNoticeText, {
  runState: {
    merged: "已完成並合併",
    not_merged: "已完成，未合併",
    failed: "失敗",
    cancelled: "已取消",
    awaiting: "等待你回應",
    stalled: "Taskfleet回報已停滯",
    handed_over: "等待後續工作代理",
  },
  roundReported: (n) => `已回報第${n}輪，正在等待主代理`,
  turnCut: "代理當時正在進行的工作已中斷。",
  queueUnsaved:
    "停止時的舊版Habitat不會保留排隊等候的訊息。如果你當時傳送的訊息沒有出現在對話中，請重新傳送。",
  cutOff: (n) => `同時有${n}項背景工作中斷。`,
  nothingCut: "沒有任何工作中斷。",
  stop: {
    idle: (at, cut) => `Pi閒置10分鐘後，於${at}停止。${cut}`,
    room: (at, cut) => `Pi於${at}停止，讓出空間給另一個對話。${cut}`,
    person: (at, cut) => `你於${at}停止了代理。${cut}`,
    crash: (at, cut) => `Pi於${at}當機。${cut}`,
    restart: (at, cut) =>
      `Habitat於${at}重新啟動（例如為了更新），Pi最晚在那時停止。${cut}`,
  },
  wokeBecause: {
    settled: "，因為它等待的執行作業已結束",
    cut_off: "，因為它等待的背景工作已中斷，不會再回報結束",
    turn_cut: "，讓它完成因重新啟動而中斷的工作",
  },
  wake: {
    asleep: "傳送訊息就能喚醒代理。它會連同你的訊息一起收到這份說明。",
    waking: "代理正在啟動…",
    awake: "代理已喚醒。傳送訊息，它就會回覆。",
    asleepWaits: "等待的工作結束後，代理會醒來。你也可以直接傳送訊息。",
    refused: "目前無法啟動代理。你傳送訊息時，它就會啟動。",
  },
  refusedBecause: (why) => `無法啟動代理。${why}`,
  markerLabel: "代理的休眠",
  cardLabel: "代理正在休眠",
  rested: (range) => `代理休眠時間：${range}`,
  resting: "代理正在休眠",
  cutList: "中斷的背景工作：",
  endedMeanwhile: "在這段期間結束",
  branchKept: "分支已保留",
  stillRunning: "仍在執行",
  runningSince: (at) => `從${at}開始執行`,
  running: "執行中",
  waitCut: "等待已中斷",
  nobodyWaits: "沒有人在等待它",
  unavailable: "目前無法讀取所有背景工作的資訊。",
  woke: (byHabitat, at, because) =>
    `${byHabitat ? "Habitat" : "你的訊息"}${at ? `於${at.trim()}` : ""}喚醒了代理${because}。代理已收到此說明。`,
  restarted: "代理已重新啟動",
  stillRunningCut: (names) => `仍在執行，但等待已中斷：${names}`,
});
