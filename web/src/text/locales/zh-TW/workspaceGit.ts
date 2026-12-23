import { locale } from "../../../i18n";
import { workspaceGitText } from "../../workspaceGit";

export default locale("zh-TW", workspaceGitText, {
  unreadable: "無法讀取Git狀態。",
  tooLarge: "Git的回應超過讀取上限。",
  unconfirmed: "無法確認Git狀態。",
  fetch: {
    remote_ssh_unavailable:
      "擷取失敗：遠端使用SSH，但伺服器上沒有可用來連線的SSH agent或金鑰。請在終端機中擷取，或將遠端改成HTTPS網址。",
    remote_auth_unavailable:
      "擷取失敗：遠端要求登入，但Git在伺服器上找不到憑證。",
    remote_unreachable: "擷取失敗：無法連線到遠端。",
    remote_rewritten:
      "沒有擷取：你的Git設定（url.insteadOf或pushInsteadOf）會將Gitea遠端的網址導向其他地方，或該遠端有多個網址。請在終端機中檢查設定。",
    remote_not_found: "擷取失敗：找不到遠端，或你沒有存取權。",
    fetch_timeout: "擷取超過45秒，因此已停止。請在終端機中擷取。",
    no_remote: "這個工作區沒有可以擷取的遠端。",
    fetch_in_progress: "已經在擷取了。",
    workspace_changed: "工作區已變更。請重新讀取狀態。",
    fetch_failed: "擷取失敗。Git沒有提供可以顯示的原因。",
  },
  refused: "伺服器沒有接受擷取的請求。",
  login: "登入工作階段已結束。請重新登入。",
  uncertain: "無法確認擷取的結果。請重新讀取狀態。",
});
