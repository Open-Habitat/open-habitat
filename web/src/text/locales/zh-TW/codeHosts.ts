import { locale } from "../../../i18n";
import { codeHostsText } from "../../codeHosts";

export default locale("zh-TW", codeHostsText, {
  connected: "正常運作",
  connectedDesc: "Git和gh可以在工作區中使用。",
  disconnected: "未連接",
  disconnectedDesc: "代理無法推送到GitHub，gh也無法使用。",
  expired: "GitHub不再接受你的授權",
  expiredDesc: "請重新連接，才能在工作區中使用GitHub。",
  pending: "正在連接",
  pendingDesc: "正在準備GitHub連線。請等連線就緒後再執行Git操作。",
  partial: "連線不完整",
  partialDesc: "GitHub連線還沒有完全就緒，Git操作可能會失敗。",
  unknown: "狀態不明",
  unknownDesc: "目前無法確認GitHub連線的狀態。",
  checking: "正在檢查",
  checkingDesc: "伺服器正在向GitHub查詢連線狀態，結果會自動更新在這裡。",
  timedOut: "GitHub連線檢查未能在時限內完成",
  timeoutDesc: "Habitat會再檢查一次連線。",
  githubErrorDesc: "GitHub傳回錯誤。Habitat會再檢查一次連線。",
  unrecognizedDesc:
    "伺服器無法辨識gh傳回的結果，因此無法確認連線。在終端機執行gh auth status可以查看詳細資訊。",
  unreachable: "GitHub沒有回應",
  unreachableDesc: "你的授權仍然保留。Habitat會再檢查一次連線。",
  verifying: "GitHub拒絕了你的授權一次",
  verifyingDesc: "Habitat會再檢查一次你的授權。",
  pushBroken: "GitHub連線修復之前無法推送。本機的工作可以繼續。",
  pushPartial: "GitHub連線就緒之前，推送可能會失敗。本機的工作可以繼續。",
  pushWaits: "目前無法推送。你可以繼續在本機工作。",
  giteaTrouble: (host) =>
    `${host}的連線恢復正常之前，無法拉取和推送。本機的工作可以繼續。`,
  gitlabTrouble: (host) =>
    `${host}的GitLab連線恢復正常之前，無法拉取和推送。本機的工作可以繼續。`,
  intro: "工作區從這些服務複製而來，代理也會推送到這些服務。",
  signedInAs: (login) => `帳號${login}`,
  logoutKeeps: "登出瀏覽器並不會移除伺服器上的授權。",
  connect: "連接GitHub",
  reconnect: "重新使用GitHub登入",
  disconnectedNotice: "已中斷與此伺服器的連接。授權仍保留在你的GitHub帳號中。",
  imported: "已匯入的工作區",
  importedNote:
    "工作區要從側邊欄開啟和移除。這裡顯示每個工作區使用哪項服務的憑證同步。",
  noneImported:
    "還沒有從這些服務匯入任何工作區。「新增工作區」會列出上述服務的程式碼儲存庫。",
  newWorkspace: "新增工作區…",
  wfTitle: "GitHub Actions工作流程",
  wfExplain:
    "代理無法變更工作流程。只有要處理CI時才允許：工作流程可以讀取儲存庫的密鑰。",
  wfShort:
    "代理可以變更GitHub Actions工作流程，而工作流程可以讀取儲存庫的密鑰。",
  wfOff: "不允許",
  wfOn: "已允許",
  wfMissing: "缺少權限",
  wfUnknown: "不明",
  wfPending: "未完成",
  wfOnDesc: "代理可以變更工作流程，而工作流程可以讀取儲存庫的密鑰。",
  wfPendingDesc: "GitHub登入沒有完成，權限沒有變更。",
  wfMissingDesc:
    "你已允許變更工作流程，但目前的授權缺少這項權限。只要推送內容含有工作流程的變更就會失敗。",
  wfUnknownDesc:
    "無法讀取授權包含的權限，因此不確定這項權限是否有效。在終端機執行gh auth status可以查看。",
  allow: "在GitHub上允許",
  allowAgain: "再次允許",
  keepOff: "不允許",
  removePerm: "移除權限",
  cancelSignIn: "取消",
  retry: "重試",
  scopeNames: {
    repo: "程式碼儲存庫",
    "read:org": "組織（讀取）",
    gist: "Gist程式碼片段",
    workflow: "變更工作流程",
  },
  scopesLabel: "權限：",
  scopesUnknown: "無法讀取權限。",
  saidKeptOff: "了解。不允許變更工作流程，之後也不會再提醒缺少這項權限。",
  wfSaveFailed: "無法儲存你的選擇。請再試一次。",
});
