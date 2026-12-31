import { locale } from "../../../i18n";
import { serverProcessesText } from "../../serverProcesses";

export default locale("zh-TW", serverProcessesText, {
  title: "伺服器上的程式",
  disclosureTitle: "管理員可以看到什麼",
  disclosure:
    "管理員可以看到程式名稱、記憶體、處理器和磁碟用量，以及正在執行的工作數量。他們看不到標題、指令、檔案或訊息。",
  off: "這裡不會讀取其他人的工作。伺服器維運人員可以在 site.json 中將 server_census 設為 true，再套用變更以啟用此功能。",
  unavailable:
    "暫時無法讀取其他人的程式。你自己的工作仍會顯示在下方。伺服器維運人員可以檢查 site.json 中的 server_census 設定和讀取服務的狀態。",
  loading: "正在讀取伺服器上的程式…",
  partial: "部分程式無法讀取。",
  empty: "沒有可顯示的程式。",
  noMatch: "沒有符合搜尋條件的程式。",
  search: "搜尋程式或帳號",
  account: "帳號",
  work: "工作",
  unknown: "其他程式",
  shellTools: "命令列工具",
  missing: "無測量值",
  service: "系統服務",
  servicePrograms: "服務程式",
  dashNote: "短橫線（–）表示沒有測量值，不代表零。",
  memoryMB: (value) => `${value} MB`,
  memoryGB: (value) => `${value} GB`,
  memoryUnderMB: "小於 1 MB",
  unbound: "其他帳號",
  unboundNote: "其他帳號是這台伺服器上未用來登入 Habitat 的 Linux 帳號。",
  unnamed: "未命名帳號",
  other: "其他程式",
  estimate: "估算值",
  memoryNote: "≈ 表示記憶體估算值，可能重複計算共用記憶體。",
  diskNote: "磁碟一欄顯示單一行程的最大測量值，不是總和。",
  ownLink: "跳到自己的工作",
});
