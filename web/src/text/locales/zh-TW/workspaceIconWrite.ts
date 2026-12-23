import { locale } from "../../../i18n";
import { workspaceIconWriteText } from "../../workspaceIconWrite";

export default locale("zh-TW", workspaceIconWriteText, {
  refusals: {
    icon_invalid: "沒有儲存圖示：這個值不是有效的圖示。",
    icon_config_unsupported:
      "沒有儲存圖示：.open-habitat.yaml的格式無法由頁面逐行編輯。請自行編輯icon那一行。",
    workspace_busy: "沒有儲存圖示：工作區正在處理另一項變更。請稍後再試。",
    workspace_changed: "沒有儲存圖示：工作區已變更。請重新載入頁面，再試一次。",
  },
  commitNotes: {
    uncommitted: "圖示已儲存，但變更尚未提交。你可以請代理提交。",
    commit_failed:
      "圖示已儲存到.open-habitat.yaml，但Git沒有接受提交。這個檔案正在等待提交。",
  },
  refused: "沒有儲存圖示。",
  uncertain: "無法確認圖示是否已儲存。頁面會重新讀取狀態。",
});
