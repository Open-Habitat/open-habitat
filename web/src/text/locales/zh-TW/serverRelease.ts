import { locale } from "../../../i18n";
import { serverReleaseText } from "../../serverRelease";

export default locale("zh-TW", serverReleaseText, {
  title: "伺服器有新版本",
  update: "伺服器更新",
  release: "正式版",
  prerelease: "預先發行版",
  details: "查看版本詳細資訊",
  newer: (tag) => `Open Habitat ${tag}已發布。`,
  bellBody: "查看有哪些變更，以及維運人員升級前需要確認的事項。",
  checked: (date) => `檢查時間：${date}`,
  loading: "正在檢查版本…",
  current: "檢查後沒有發現比伺服器目前版本更新的版本。",
  unknown: "無法比較伺服器執行中的版本與已發布的版本。",
  unavailable: "無法檢查版本。請稍後再試。",
  expired: "版本資訊已過時。請重新檢查。",
  retry: "重新檢查",
  later: "明天提醒我",
  dismiss: "略過這個版本",
  restore: "還原通知",
  hidden: "這個瀏覽器已隱藏此版本的通知。",
  snoozed: (date) => `將於${date}在這個瀏覽器中提醒。`,
  saveError: "無法在這個瀏覽器中儲存你的通知偏好。",
  running: "伺服器執行中的版本",
  runningVersion: (version) => `目前執行${version}`,
  predecessor: "升級路徑：尚未確認支援從哪個版本開始升級。",
  preflight: "這則通知不會在主機上執行事前檢查，也不代表核准維護作業。",
  prepare: "準備更新",
  adviceTitle: "準備更新",
  advice:
    "請先查看版本說明，確認支援從哪個版本開始升級。在同意任何停機時間之前，請主機維運人員從獨立的維護工作階段檢查升級計畫。你可能需要先升級到中間版本。",
  advisoryOnly: "這個畫面不會執行主機檢查，也不會安裝更新。",
  askNotice: "我該怎麼告訴其他人？",
  answerNotice:
    "範例訊息：「我們正在安排維護作業，時間會另行公告。請在停機前儲存你的工作，因為進行中的工作可能會中斷。」",
  askUnreachable: "如果Habitat打不開怎麼辦？",
  answerUnreachable:
    "請主機維運人員從獨立的維護工作階段檢查進行中的升級狀態。不要只因為瀏覽器沒有回應，就開始第二次升級。",
  releaseNotes: "此版本的變更（GitHub）",
  instructions: "此版本的升級說明（GitHub）",
  back: "返回版本詳細資訊",
  close: "關閉",
});
