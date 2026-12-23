import { locale } from "../../../i18n";
import { workspaceIconWriteText } from "../../workspaceIconWrite";

export default locale("zh-TW", workspaceIconWriteText, {
  refusals: {
    icon_invalid: "圖示未儲存：該值不是有效的圖示。",
    icon_config_unsupported:
      "圖示未儲存：頁面無法逐行編輯目前格式的.open-habitat.yaml。請自行編輯icon行。",
    workspace_busy: "圖示未儲存：工作區正在進行另一項變更。請稍後重試。",
    workspace_changed:
      "圖示未儲存：工作區發生了變化。請重新載入頁面，然後重試。",
  },
  commitNotes: {
    uncommitted: "圖示已儲存，但變更尚未提交。你可以讓代理提交這些變更。",
    commit_failed:
      "圖示已儲存到.open-habitat.yaml，但Git沒有接受提交。該檔案仍待提交。",
  },
  refused: "圖示未儲存。",
  uncertain: "無法確認圖示是否已儲存。頁面會重新讀取狀態。",
});
