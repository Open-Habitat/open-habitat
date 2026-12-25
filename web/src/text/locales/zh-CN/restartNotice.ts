import { locale } from "../../../i18n";
import { restartNoticeText } from "../../restartNotice";

export default locale("zh-CN", restartNoticeText, {
  runState: {
    merged: "已完成并合并",
    not_merged: "已完成，未合并",
    failed: "失败",
    cancelled: "已取消",
    awaiting: "等待你回应",
    stalled: "Taskfleet报告其已停滞",
    handed_over: "等待后续工作智能体",
  },
  roundReported: (n) => `已报告第${n}轮，正在等待主智能体`,
  turnCut: "智能体当时正在进行的工作被中断。",
  queueUnsaved:
    "停止时的旧版Habitat不会保存排队等待的消息。如果你当时发送的消息没有出现在对话中，请重新发送。",
  cutOff: (n) => `同时有${n}个后台任务被中断。`,
  nothingCut: "没有工作被中断。",
  stop: {
    idle: (at, cut) => `Pi在空闲10分钟后，于${at}停止。${cut}`,
    room: (at, cut) => `Pi于${at}停止，以便为另一个对话腾出空间。${cut}`,
    person: (at, cut) => `你于${at}停止了智能体。${cut}`,
    crash: (at, cut) => `Pi于${at}崩溃。${cut}`,
    restart: (at, cut) =>
      `Habitat于${at}重新启动（例如因为更新），Pi最迟在那时停止。${cut}`,
  },
  wokeBecause: {
    settled: "，因为它等待的运行已结束",
    cut_off: "，因为它等待的后台任务被中断，不会再报告结束",
    turn_cut: "，以便它完成因重新启动而中断的工作",
  },
  wake: {
    asleep: "写消息即可唤醒智能体。它会随你的消息收到同样的说明。",
    waking: "智能体正在启动…",
    awake: "智能体已唤醒。发送消息后，它就会回复。",
    asleepWaits: "等待的工作结束后，智能体会醒来。你也可以直接写消息。",
    refused: "目前未能启动智能体。你发送消息时，它会启动。",
  },
  refusedBecause: (why) => `未能启动智能体。${why}`,
  markerLabel: "智能体的休眠",
  cardLabel: "智能体正在休眠",
  rested: (range) => `智能体休眠时间：${range}`,
  resting: "智能体正在休眠",
  cutList: "被中断的后台任务：",
  endedMeanwhile: "在此期间结束",
  branchKept: "分支已保留",
  stillRunning: "仍在运行",
  runningSince: (at) => `从${at}开始运行`,
  running: "正在运行",
  waitCut: "等待被中断",
  nobodyWaits: "没有智能体在等待它",
  unavailable: "目前无法读取全部后台任务的信息。",
  woke: (byHabitat, at, because) =>
    `${byHabitat ? "Habitat" : "你的消息"}${at ? `于${at.trim()}` : ""}唤醒了智能体${because}。智能体已收到此说明。`,
  restarted: "智能体已重新启动",
  stillRunningCut: (names) => `仍在运行，等待被中断：${names}`,
});
