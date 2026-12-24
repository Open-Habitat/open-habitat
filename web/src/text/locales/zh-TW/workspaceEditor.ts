import { locale } from "../../../i18n";
import { workspaceEditorText } from "../../workspaceEditor";

export default locale("zh-TW", workspaceEditorText, {
  waitingForYou: "等待你回應",
  phoneTitle: "視窗太窄，無法使用VS Code。",
  phoneBody: "如果VS Code中有變更，請先儲存（Ctrl+S）。",
  phoneStay: "留在VS Code",
  phoneSwitch: "切換到手機版編輯器",
  fileNotFound: (path) => `在工作區中找不到${path}。`,
  notYetReceived: "VS Code還沒有接收檔案。請稍後再試。",
  sessionEnded: "你的登入工作階段已結束。請重新登入。",
  noOpenReply: "開啟檔案時沒有收到回應。",
  vscodeFailed: "無法開啟VS Code",
  vscodeFailedDetail: "編輯器沒有啟動，或登入工作階段沒有傳給編輯器。",
  retry: "重試",
  loadingInterface: "正在載入編輯器",
  startingVSCode: "正在啟動VS Code",
  firstOpenSlow:
    "第一次開啟可能需要半分鐘。編輯器會持續執行，直到半小時沒有使用為止。",
  loadingEditor: "正在載入編輯器",
  loadingViewer: "正在開啟檔案…",
  workspaceGone:
    "這個工作區已不是所選的工作區，或已無法使用。尚未儲存的文字會保留，直到你關閉為止。",
  vscodeFrame: "VS Code：工作區編輯器",
  linkedWorkspace: (name) => `透過連結顯示${name}的檔案。`,
  closeEditor: "關閉編輯器",
  site_off:
    "管理員已停用工作區的VS Code；已儲存的檔案和擴充功能會保留，你可以在編輯器設定中選擇CodeMirror 6。",
  rules_unavailable:
    "無法檢查VS Code的使用限制。你可以在編輯器設定中選擇CodeMirror 6。",
  disconnectedTitle: "VS Code已中斷連線",
  disconnectedBody: "如果仍看得到未儲存的文字，請先複製，再重新啟動VS Code。",
  restartDisconnected: "重新啟動VS Code",
  editor: "編輯器",
  openEditor: "開啟編輯器",
});
