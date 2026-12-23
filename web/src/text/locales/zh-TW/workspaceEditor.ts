import { locale } from "../../../i18n";
import { workspaceEditorText } from "../../workspaceEditor";

export default locale("zh-TW", workspaceEditorText, {
  waitingForYou: "等待你回應",
  phoneTitle: "視窗太窄，無法使用VS Code。",
  phoneBody: "如果VS Code中有變更，請先儲存（Ctrl+S）。",
  phoneStay: "留在VS Code",
  phoneSwitch: "切換到手機編輯器",
  fileNotFound: (path) => `在工作區中找不到${path}。`,
  notYetReceived: "VS Code尚未接收此檔案。請稍後重試。",
  sessionEnded: "你的登入工作階段已結束。請重新登入。",
  noOpenReply: "開啟檔案的請求沒有得到回應。",
  vscodeFailed: "未能開啟VS Code",
  vscodeFailedDetail: "編輯器沒有啟動，或登入工作階段未能傳遞給編輯器。",
  retry: "重試",
  loadingInterface: "正在載入編輯器介面",
  startingVSCode: "正在啟動VS Code",
  firstOpenSlow:
    "首次開啟可能需要半分鐘。編輯器會一直執行，直到連續半小時無人使用。",
  loadingEditor: "正在載入編輯器",
  loadingViewer: "正在開啟檔案…",
  workspaceGone:
    "此工作區已不再選中或不可用。未儲存的文字會保留，直到你將其關閉。",
  vscodeFrame: "VS Code：工作區編輯器",
  linkedWorkspace: (name) => `正在通過連結顯示${name}的檔案。`,
  closeEditor: "關閉編輯器",
  editor: "編輯器",
  openEditor: "開啟編輯器",
});
