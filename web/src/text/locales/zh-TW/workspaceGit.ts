import { locale } from "../../../i18n";
import { workspaceGitText } from "../../workspaceGit";

export default locale("zh-TW", workspaceGitText, {
  unreadable: "無法讀取Git狀態。",
  tooLarge: "Git的回應超出讀取上限。",
  unconfirmed: "無法確認Git狀態。",
  fetch: {
    remote_ssh_unavailable:
      "獲取失敗：遠端儲存庫使用SSH，而伺服器上沒有可用於建立連線的SSH代理程式或金鑰。請在終端機中獲取，或將遠端儲存庫改為HTTPS地址。",
    remote_auth_unavailable:
      "獲取失敗：遠端儲存庫要求登入，但Git在伺服器上未找到憑證。",
    remote_unreachable: "獲取失敗：無法連線遠端儲存庫。",
    remote_rewritten:
      "未執行獲取：你的Git設定（url.insteadOf或pushInsteadOf）會將Gitea遠端儲存庫的地址重定向到別處，或者該遠端儲存庫有多個地址。請在終端機中檢查設定。",
    remote_not_found: "獲取失敗：未找到遠端儲存庫，或者你沒有存取權限。",
    fetch_timeout: "獲取用時超過45秒，已被停止。請在終端機中獲取。",
    no_remote: "該工作區沒有可供獲取的遠端儲存庫。",
    fetch_in_progress: "獲取已在進行中。",
    workspace_changed: "工作區已變更。請重新讀取狀態。",
    fetch_failed: "獲取失敗。Git沒有給出可以顯示的原因。",
  },
  refused: "伺服器未接受獲取請求。",
  login: "登入工作階段已結束。請重新登入。",
  uncertain: "無法確認獲取結果。請重新讀取狀態。",
});
