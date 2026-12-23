import { locale } from "../../../i18n";
import { browserShellText } from "../../browserShell";

export default locale("zh-TW", browserShellText, {
  taskfleetWindowClosed: "Taskfleet視窗已關閉。",
  shellEnded: "終端機已結束，其tmux工作階段也已關閉。",
  lostBeforeOpen:
    "終端機開啟之前連線就中斷了，但終端機可能還是開啟了。請重新開啟窗格確認。",
  ended: "終端機已結束。",
  detachedNamed: (name) =>
    `已與${name}分離。視窗會在Taskfleet中繼續執行；可以從tmux選單重新接上。`,
  stopped: (name) => `已停止${name}。`,
  stopUncertain: "無法確認終端機是否已停止。正在重新讀取終端機清單。",
  listFailed: "無法讀取終端機清單。請再試一次。",
  opening: "正在開啟終端機…",
  connecting: "正在連線到終端機…",
  detachedElsewhere: "終端機已在其他地方分離，仍在tmux中繼續執行。",
  rejoin: "重新接上",
  noClipboard: "瀏覽器不允許存取剪貼簿。請按Ctrl+V或長按來貼上。",
  copyRefused: "瀏覽器不允許複製。",
  terminalLabel: (name, readOnly) =>
    `終端機${name}${readOnly ? "（唯讀）" : ""}`,
  stopQuestion: (name) => `要停止${name}嗎？`,
  program: "某個程式",
  running: (command) => (
    <>
      終端機正在執行{command}
      。停止後，該程式會結束，終端機的tmux工作階段也會關閉。
    </>
  ),
  hideInstead: "如果只是不想看到終端機，隱藏窗格就好：終端機會繼續執行。",
  dismissNotice: "關閉通知",
  cancel: "取消",
  stop: "停止終端機",
});
