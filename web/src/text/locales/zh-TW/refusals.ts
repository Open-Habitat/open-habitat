import { locale } from "../../../i18n";
import { refusalsText } from "../../refusals";

export default locale("zh-TW", refusalsText, {
  capacity: "同時工作中的對話太多。請等某個回合結束，或停止其中一個對話。",
  historyDamaged:
    "對話的歷史記錄檔案中有一行損毀，因此Habitat不會顯示歷史記錄，也不會接著它啟動代理。檔案原封不動，保留在你家目錄的.pi/agent/sessions資料夾中；請在新對話中繼續，或在另一個對話中請代理檢查這個檔案。",
  quotaFull:
    "你的儲存空間已滿，無法將不完整的那行歷史記錄移到別處。請自行到「設定 › 儲存空間」釋出空間（清空垃圾桶，或先刪除工作區，再從垃圾桶中刪除），然後重試。",
  storageFull:
    "伺服器的磁碟已滿，無法將不完整的那行歷史記錄移到別處。請自行到「設定 › 儲存空間」釋出空間（清空垃圾桶，或先刪除工作區，再從垃圾桶中刪除），然後重試。",
  writerPresent: "另一個Pi正在寫入這個對話，例如在終端機中。",
  readOnlyStart: "這個對話不是從瀏覽器開始的，因此是唯讀。",
  sourceUnavailable: "目前無法讀取Pi的安裝或歷史記錄。",
  startFailed: "Pi在啟動時停止了。",
  startUnknown: "Habitat無法確認這個對話沒有在其他地方寫入。",
  startWorkspaceGone:
    "找不到這個對話的工作區，或工作區正在刪除。代理沒有在其他地方啟動。",
  startWorkspaceChanged:
    "這個對話的工作區資料夾，已不是對話開始時的那一個。代理沒有啟動。",
  startNoHistory: "這個對話沒有歷史記錄，無法據以重新啟動代理。",
  undeliveredMessages:
    "對話中有一則訊息正在等待代理啟動，關閉對話會遺失這則訊息。請重試啟動或取回訊息，然後再關閉。",
  notEmpty: "這個對話已經有回合，因此會封存，而不是刪除。",
  conversationBusy: "代理正在啟動或工作中。請等代理閒置或停止。",
  noNativeHistory: "這個對話沒有歷史記錄可以封存。請改為關閉對話。",
  cloneRunning: "正在匯入GitHub儲存庫或準備匯入。請等待完成後再試。",
  checkoutCheck: "正在檢查GitHub工作副本。請稍後再試。",
  worktreeCreate: "正在建立另一個工作樹代理。請等待完成後再試。",
  worktreeCleanup: "正在清理工作樹。請等待完成後再試。",
  deletionRunning: "正在刪除或還原工作區。請等待完成後再試。",
  archiveRunning: "正在封存或還原對話。請稍後再試。",
  settingsRunning: "正在建立工作區或變更工作區設定。請稍後再試。",
  identityRunning: "正在儲存Git作者資訊。請稍後再試。",
  publishRunning: "正在將工作區發布到GitHub。請等待完成後再試。",
  disconnectRunning: "正在中斷GitHub連線。請稍後再試。",
  busy: "剛才有另一項變更還在處理。請重試。",
  writerConflict: "有代理正在其他地方寫入這個對話，例如在終端機中。",
  changed: "狀態已在其他地方變更。請重新整理後再試。",
  workspaceMissing: "找不到工作區。",
  workspaceModelUnavailable:
    "無法使用工作區的預設模型。請在工作區的「模型」方塊中變更或清除選擇。",
  rule: {
    off: "本站規則已暫停此功能。",
    unread: "無法讀取本站規則，因此AI模型已暫停使用。請聯絡管理員。",
    model: (name) =>
      name ? `本站規則已暫停使用${name}。` : "本站規則已暫停使用此模型。",
    ownKey: "本站規則已暫停使用個人API金鑰。",
    use: (name) => `你可以使用${name}開始新對話。`,
    shared:
      "本站規則已暫停使用共用對話的模型。請在一般對話中繼續，或聯絡管理員。",
    none: "沒有其他可用的模型。請在「設定 › AI」中連接允許的服務，或聯絡管理員。",
  },
  workspaceExists: "已有同名的工作區。",
  workspaceUncertain: "無法可靠地讀取工作區的狀態。",
  readOnly: "歷史記錄是唯讀。",
  replyTargetGone:
    "你回覆的訊息已不在這個對話中。請移除引用後傳送，或選擇其他訊息。",
  worktreeBase:
    "工作區沒有分支可以用來建立工作樹（HEAD處於分離狀態，或還沒有提交）。",
  worktreeUnavailable: "無法建立工作樹和分支。請檢查工作區的Git狀態。",
  session: "目前的登入工作階段不允許這項變更。請重新載入頁面或重新登入。",
  wait: "伺服器要求稍候片刻。",
  refused: "伺服器沒有接受這項變更。",
  reverted: "變更未儲存。已還原先前的狀態。",
});
