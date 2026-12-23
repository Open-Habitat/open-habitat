import { locale } from "../../../i18n";
import { browserShellText } from "../../browserShell";

export default locale("zh-TW", browserShellText, {
  taskfleetWindowClosed: "Taskfleet視窗已關閉。",
  shellEnded: "終端機已結束。其tmux工作階段已關閉。",
  lostBeforeOpen:
    "連線在終端機開啟之前斷開。終端機仍可能已經開啟；請重新開啟窗格進行確認。",
  ended: "終端機已結束。",
  detachedNamed: (name) =>
    `已與${name}分離。該視窗仍在Taskfleet中繼續執行；可從tmux選單重新接入。`,
  stopped: (name) => `已停止${name}。`,
  stopUncertain: "無法確認終端機是否已停止。將重新讀取終端機列表。",
  listFailed: "無法讀取終端機列表。請重試。",
  opening: "正在開啟終端機…",
  connecting: "正在連線終端機…",
  detachedElsewhere: "終端機已在別處被分離。它仍在tmux中繼續執行。",
  rejoin: "重新接入",
  noClipboard: "瀏覽器不允許存取剪貼簿。請按Ctrl+V或長按進行貼上。",
  copyRefused: "瀏覽器不允許複製。",
  terminalLabel: (name, readOnly) =>
    `終端機${name}${readOnly ? "（唯讀）" : ""}`,
  stopQuestion: (name) => `要停止${name}嗎？`,
  program: "一個程式",
  running: (command) => (
    <>其中正在執行{command}。停止會結束它，並關閉該終端機的tmux工作階段。</>
  ),
  hideInstead: "如果只是不想看到終端機，請隱藏窗格：終端機會繼續執行。",
  dismissNotice: "關閉通知",
  cancel: "取消",
  stop: "停止終端機",
});
