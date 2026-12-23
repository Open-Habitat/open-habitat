import { locale } from "../../../i18n";
import { restartNoticeText } from "../../restartNotice";

export default locale("zh-TW", restartNoticeText, {
  runState: {
    merged: "已完成併合並",
    not_merged: "已完成，未合併",
    failed: "失敗",
    cancelled: "已取消",
    awaiting: "等待你回應",
    stalled: "Taskfleet報告其已停滯",
  },
  roundReported: (n) => `已報告第${n}輪，正在等待主代理`,
  turnCut: "代理當時正在進行的工作被中斷。",
  cutOff: (n) => `同時有${n}個背景任務被中斷。`,
  nothingCut: "沒有工作被中斷。",
  stop: {
    idle: (at, cut) => `Pi在空閒10分鐘後，於${at}停止。${cut}`,
    room: (at, cut) => `Pi於${at}停止，以便為另一個對話騰出空間。${cut}`,
    person: (at, cut) => `你於${at}停止了代理。${cut}`,
    crash: (at, cut) => `Pi於${at}崩潰。${cut}`,
    restart: (at, cut) =>
      `Habitat於${at}重新啟動（例如因為更新），Pi最遲在那時停止。${cut}`,
  },
  wokeBecause: {
    settled: "，因為它等待的執行已結束",
    cut_off: "，因為它等待的背景任務被中斷，不會再報告結束",
    turn_cut: "，以便它完成因重新啟動而中斷的工作",
  },
  wake: {
    asleep: "寫訊息即可喚醒代理。它會隨你的訊息收到同樣的說明。",
    waking: "代理正在啟動…",
    awake: "代理已喚醒。傳送訊息後，它就會回覆。",
    refused: "目前未能啟動代理。你傳送訊息時，它會啟動。",
  },
  refusedBecause: (why) => `未能啟動代理。${why}`,
  markerLabel: "代理的休眠",
  cardLabel: "代理正在休眠",
  rested: (range) => `代理休眠時間：${range}`,
  resting: "代理正在休眠",
  cutList: "被中斷的背景任務：",
  endedMeanwhile: "在此期間結束",
  branchKept: "分支已保留",
  stillRunning: "仍在執行",
  runningSince: (at) => `從${at}開始執行`,
  running: "正在執行",
  waitCut: "等待被中斷",
  nobodyWaits: "沒有代理在等待它",
  unavailable: "目前無法讀取全部背景任務的資訊。",
  woke: (byHabitat, at, because) =>
    `${byHabitat ? "Habitat" : "你的訊息"}${at ? `於${at.trim()}` : ""}喚醒了代理${because}。代理已收到此說明。`,
  restarted: "代理已重新啟動",
  stillRunningCut: (names) => `仍在執行，等待被中斷：${names}`,
});
