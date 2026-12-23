import { locale } from "../../../i18n";
import { codeHostsText } from "../../codeHosts";

export default locale("zh-TW", codeHostsText, {
  connected: "可用",
  connectedDesc: "Git和gh可在工作區中正常使用。",
  disconnected: "未連線",
  disconnectedDesc: "代理無法推送到GitHub，gh也無法使用。",
  expired: "GitHub不再接受你的授權",
  expiredDesc: "請重新連線，以便在工作區中使用GitHub。",
  pending: "正在連線",
  pendingDesc: "正在準備GitHub連線。請等待完成後再使用Git操作。",
  partial: "部分連線",
  partialDesc: "GitHub連線尚未完全就緒，Git操作可能會失敗。",
  unknown: "狀態未知",
  unknownDesc: "目前無法確認GitHub連線的狀態。",
  checking: "正在檢查",
  checkingDesc: "伺服器正在向GitHub查詢連線狀態。這裡的狀態會自動更新。",
  timedOut: "GitHub連線檢查未能及時完成",
  timeoutDesc: "Habitat會再次檢查連線。",
  githubErrorDesc: "GitHub返回了錯誤。Habitat會再次檢查連線。",
  unrecognizedDesc:
    "伺服器上的gh返回了伺服器無法識別的結果，因此無法確認連線狀態。可在終端機中執行gh auth status瞭解詳情。",
  unreachable: "GitHub沒有回應",
  unreachableDesc: "你的授權仍已儲存。Habitat會再次檢查連線。",
  verifying: "GitHub拒絕了一次你的授權",
  verifyingDesc: "Habitat會再次檢查你的授權。",
  pushBroken: "修復GitHub連線之前無法推送。本地工作可以繼續。",
  pushPartial: "GitHub連線就緒之前，推送可能會失敗。本地工作可以繼續。",
  pushWaits: "目前無法推送。你可以繼續在本地工作。",
  giteaTrouble: (host) =>
    `與${host}的連線恢復正常之前，無法拉取和推送。本地工作可以繼續。`,
  gitlabTrouble: (host) =>
    `與GitLab伺服器${host}的連線恢復正常之前，無法拉取和推送。本地工作可以繼續。`,
  intro: "工作區從這些服務複製，代理也向這些服務推送。",
  signedInAs: (login) => `帳號${login}`,
  logoutKeeps: "在瀏覽器中登出不會移除伺服器上的授權。",
  connect: "連線GitHub",
  reconnect: "重新用GitHub登入",
  disconnectedNotice: "已從此伺服器斷開連線。授權仍保留在你的GitHub帳號中。",
  imported: "已匯入的工作區",
  importedNote:
    "請在側邊欄中開啟和移除工作區。這裡顯示每個工作區使用哪個服務的憑證進行同步。",
  noneImported:
    "還沒有從這些服務匯入工作區。「新增工作區」會列出上述服務中的程式碼儲存庫。",
  newWorkspace: "新增工作區…",
  wfTitle: "GitHub Actions工作流",
  wfExplain:
    "代理無法變更工作流。請僅在需要處理CI時允許：工作流可以讀取程式碼儲存庫的機密資訊。",
  wfShort:
    "代理可以變更GitHub Actions工作流，而工作流可以讀取程式碼儲存庫的機密資訊。",
  wfOff: "未允許",
  wfOn: "已允許",
  wfMissing: "缺少權限",
  wfUnknown: "未知",
  wfPending: "未完成",
  wfOnDesc: "代理可以變更工作流，而工作流可以讀取程式碼儲存庫的機密資訊。",
  wfPendingDesc: "GitHub登入未完成。權限沒有變化。",
  wfMissingDesc:
    "你已允許變更工作流，但目前授權缺少此權限。包含工作流變更的推送會失敗。",
  wfUnknownDesc:
    "無法讀取授權所含的權限，因此不清楚此權限是否有效。可在終端機中執行gh auth status檢視。",
  allow: "在GitHub上允許",
  allowAgain: "重新允許",
  keepOff: "不允許",
  removePerm: "移除權限",
  cancelSignIn: "取消",
  retry: "重試",
  scopeNames: {
    repo: "程式碼儲存庫",
    "read:org": "組織（讀取）",
    gist: "Gist程式碼片段",
    workflow: "變更工作流",
  },
  scopesLabel: "權限：",
  scopesUnknown: "無法讀取權限。",
  saidKeptOff: "好的。不允許變更工作流，也不會再提示缺少此權限。",
  wfSaveFailed: "未能儲存選擇。請重試。",
});
