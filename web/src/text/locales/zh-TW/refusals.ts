import { locale } from "../../../i18n";
import { refusalsText } from "../../refusals";

export default locale("zh-TW", refusalsText, {
  capacity: "同時工作的對話已過多。請等待某一回合結束，或停止其中一個對話。",
  historyDamaged:
    "對話的歷史記錄檔案中有一行已損壞，因此Habitat不會顯示歷史記錄，也不會在此基礎上啟動代理。檔案原樣保留在你家目錄的.pi/agent/sessions資料夾中；請在新對話中繼續，或在另一個對話中讓代理檢查該檔案。",
  quotaFull:
    "你的儲存空間已滿，無法將不完整的歷史記錄行另行儲存。請自行在「設定 › 儲存空間」中釋放空間（清空垃圾桶，或刪除一個工作區，再從垃圾桶中將其刪除），然後重試。",
  storageFull:
    "伺服器的磁碟已滿，無法將不完整的歷史記錄行另行儲存。請自行在「設定 › 儲存空間」中釋放空間（清空垃圾桶，或刪除一個工作區，再從垃圾桶中將其刪除），然後重試。",
  writerPresent: "另一個Pi正在寫入此對話，例如在終端機中。",
  readOnlyStart: "此對話不是從瀏覽器開始的，因此為唯讀。",
  sourceUnavailable: "暫時無法讀取Pi的安裝或歷史記錄。",
  startFailed: "Pi在啟動過程中停止了。",
  startUnknown: "Habitat無法確認此對話沒有正在別處寫入。",
  startWorkspaceGone:
    "找不到此對話的工作區，或者該工作區正在刪除。代理沒有在別處啟動。",
  startWorkspaceChanged:
    "此對話的工作區現在與對話開始時不是同一個資料夾。代理未啟動。",
  startNoHistory: "此對話沒有可用於重新啟動代理的歷史記錄。",
  undeliveredMessages:
    "對話中有一則訊息正在等待代理啟動，關閉後會丟失。請重試啟動或撤回訊息，然後再關閉對話。",
  notEmpty: "對話中已有回合，因此會將其封存，而不是刪除。",
  conversationBusy: "代理正在啟動或工作。請等待它空閒或停止。",
  noNativeHistory: "對話沒有可封存的歷史記錄。請直接關閉對話。",
  cloneRunning: "正在匯入或準備GitHub程式碼儲存庫。請等待完成後重試。",
  checkoutCheck: "正在檢查GitHub工作副本。請稍後重試。",
  worktreeCreate: "正在建立另一個工作樹代理。請等待完成後重試。",
  worktreeCleanup: "正在清理工作樹。請等待完成後重試。",
  deletionRunning: "正在刪除或恢復工作區。請等待完成後重試。",
  archiveRunning: "正在封存或恢復對話。請稍後重試。",
  settingsRunning: "正在建立工作區或變更其設定。請稍後重試。",
  identityRunning: "正在儲存Git作者資訊。請稍後重試。",
  publishRunning: "正在將工作區釋出到GitHub。請等待完成後重試。",
  disconnectRunning: "正在斷開GitHub連線。請稍後重試。",
  busy: "剛才正在進行另一項變更。請重試。",
  writerConflict: "代理正在別處寫入此對話，例如在終端機中。",
  changed: "狀態已在別處變更。請重新整理後重試。",
  workspaceMissing: "找不到該工作區。",
  workspaceModelUnavailable:
    "工作區的預設模型不可用。請在工作區的「模型」圖塊中變更或清除選擇。",
  workspaceExists: "已存在同名工作區。",
  workspaceUncertain: "無法可靠地讀取工作區的狀態。",
  readOnly: "歷史記錄為唯讀。",
  replyTargetGone:
    "你回覆的訊息已不在此對話中。請不帶引用傳送，或選擇其他訊息。",
  worktreeBase:
    "工作區沒有可用於建立工作樹的分支（HEAD處於分離狀態，或尚無提交）。",
  worktreeUnavailable: "未能建立工作樹和分支。請檢查工作區的Git狀態。",
  session: "登入工作階段不允許此變更。請重新載入頁面或重新登入。",
  wait: "伺服器要求稍等片刻。",
  refused: "伺服器未接受此變更。",
  reverted: "變更未儲存。已恢復到之前的狀態。",
});
