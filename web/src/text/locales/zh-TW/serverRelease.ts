import { locale } from "../../../i18n";
import { serverReleaseText } from "../../serverRelease";

export default locale("zh-TW", serverReleaseText, {
  title: "伺服器新版本",
  update: "伺服器更新",
  release: "正式版本",
  prerelease: "預釋出版本",
  details: "檢視版本詳情",
  newer: (tag) => `Open Habitat ${tag}已釋出。`,
  bellBody: "檢視有哪些變化，以及管理員在升級前需要檢查什麼。",
  checked: (date) => `檢查於${date}`,
  loading: "正在檢查版本…",
  current: "檢查未發現比伺服器目前執行版本更新的版本。",
  unknown: "無法將伺服器目前執行的版本與已釋出的版本進行比較。",
  unavailable: "無法檢查版本。請稍後重試。",
  expired: "版本資訊已過期。請重新檢查。",
  retry: "重新檢查",
  later: "明天提醒我",
  dismiss: "忽略此版本",
  restore: "恢復通知",
  hidden: "此版本的通知已在此瀏覽器中隱藏。",
  snoozed: (date) => `將於${date}在此瀏覽器中提醒。`,
  saveError: "無法在此瀏覽器中儲存你的通知偏好。",
  running: "伺服器目前執行",
  runningVersion: (version) => `正在執行${version}`,
  predecessor: "升級路徑：尚未核實支援的起始版本。",
  preflight: "此通知不會在主機上執行預檢，也不代表核准維護。",
  prepare: "準備更新",
  adviceTitle: "準備更新",
  advice:
    "請檢視版本說明，瞭解支援的起始版本。在商定任何停機時間之前，請讓主機管理員通過單獨的維護工作階段檢查升級排程。你可能需要先升級到中間版本。",
  advisoryOnly: "此檢視不會執行主機檢查，也不會安裝更新。",
  askNotice: "我該怎麼告訴其他人？",
  answerNotice:
    "範例訊息：「我們正在排程維護，具體時間將另行通知。請在停機前儲存你的工作，因為正在進行的工作可能會中斷。」",
  askUnreachable: "如果Habitat打不開怎麼辦？",
  answerUnreachable:
    "請讓主機管理員通過單獨的維護工作階段檢查已在進行的升級的狀態。不要僅僅因為瀏覽器沒有回應就開始第二次升級。",
  releaseNotes: "此版本的變化（GitHub）",
  instructions: "此版本的升級說明（GitHub）",
  back: "返回版本詳情",
  close: "關閉",
});
