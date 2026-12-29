import { locale } from "../../../i18n";
import { serverProcessesText } from "../../serverProcesses";

export default locale("zh-TW", serverProcessesText, {
  title: "伺服器上的程式",
  disclosure:
    "管理員可以看到程式名稱、記憶體、處理器和磁碟用量，以及正在執行的工作數量。他們看不到標題、指令、檔案或訊息。",
  off: "這裡不會讀取其他人的工作。伺服器維運人員可以在 site.json 中將 server_census 設為 true，再套用變更以啟用此功能。",
  unavailable:
    "暫時無法讀取其他人的程式。你自己的工作仍會顯示在下方。伺服器維運人員可以檢查 site.json 中的 server_census 設定和讀取服務的狀態。",
  loading: "正在讀取伺服器上的程式…",
  partial: "部分程式無法讀取。缺少的測量值以短橫線顯示。",
  empty: "沒有可顯示的程式。",
  noMatch: "沒有符合搜尋條件的程式。",
  search: "搜尋程式或帳號",
  sort: "帳號排序",
  sortPrograms: "程式排序",
  total: "合計",
  account: "帳號",
  program: "程式",
  memory: "記憶體",
  cpu: "核心數",
  disk: "磁碟",
  work: "工作",
  mode: "顯示方式",
  programs: "程式清單",
  groups: "按工作分組",
  unknown: "其他程式",
  missing: "無測量值",
  service: "系統服務",
  unbound: "其他帳號",
  unnamed: "未命名帳號",
  other: "其他程式",
  conversation: "對話",
  worker: "工作者",
  managed_process: "受管理程式",
  unassociated: "未分組",
  note: "如果沒有某個帳號的記憶體或磁碟用量總計，就按該帳號內測量值最大的程式排序。不同程式的記憶體測量值可能包含同一部分記憶體。磁碟數字表示每秒讀寫的資料量，而不是已占用的磁碟空間。",
});
