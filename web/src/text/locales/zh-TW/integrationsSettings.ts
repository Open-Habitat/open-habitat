import { locale } from "../../../i18n";
import { integrationsSettingsText } from "../../integrationsSettings";

export default locale("zh-TW", integrationsSettingsText, {
  refusals: {
    credentials_rejected: "伺服器不接受此使用者名稱或密碼。未儲存任何內容。",
    server_unreachable:
      "無法連線到伺服器。請檢查伺服器的名稱、埠和安全設定。未儲存任何內容。",
    endpoint_rejected:
      "在該DAV地址沒有找到日曆或聯絡人，或伺服器重定向到了另一個域名。請檢查地址。未儲存任何內容。",
    account_exists: "此帳號已連線。",
    account_missing: "該帳號已不存在。頁面將重新整理。",
    provider_unavailable: "此整合在此伺服器上不可用。",
    level_unavailable:
      "此級別在此伺服器上不可用。請選擇其他級別，或讓管理員啟用它。",
    redirect_invalid: "這不是登入結束時的地址。請從位址列貼上完整地址。",
    quota_insufficient:
      "你的家目錄空間已不足以容納所選資料夾。請少選一個資料夾。",
    attempt_active: "登入或首次同步正在進行。請等待其結束。",
    attempt_not_found: "此次登入已失效。請重新開始。",
    organisation_unavailable: "此伺服器不允許該組織。請聯絡伺服器管理員。",
    organisation_required:
      "此地址已連線到多個組織。請重新載入頁面，然後從卡片上重試。",
  },
  orgUnavailable: (label) => `此伺服器不允許${label}。請聯絡伺服器管理員。`,
  gitea: {
    invalid_address: "請輸入伺服器的HTTPS地址，例如https://git.example.org。",
    forbidden_destination: "不能連線到此地址。請輸入Gitea伺服器自己的地址。",
    unreachable:
      "伺服器沒有回應。請檢查地址，以及Habitat與該伺服器的網路連線。",
    tls_untrusted:
      "無法驗證伺服器的證書。管理員需要將其證書頒發機構新增到受信任列表中。",
    redirect_refused: "伺服器重定向到了另一個地址。請輸入Gitea的最終地址。",
    not_gitea: "此地址沒有Gitea回應。請檢查地址及其可能包含的路徑。",
    invalid_token: "權杖中包含存取權杖不應有的字元。請重新複製。",
    token_rejected: "權杖被拒絕。請在Gitea中檢查權杖及其讀取權限。",
    insufficient_scope:
      "權杖缺少使用者資料或程式碼儲存庫的讀取權限。請授予read:user和write:repository。",
    account_mismatch: "權杖所屬的Gitea帳號與此連線的帳號不同。",
    connection_exists: "此Gitea帳號或權杖已連線。",
    native_conflict: "tea的設定中已有同名或重複的登入項。請用tea解決此問題。",
    connection_changed: "連線已變更。頁面將重新整理。",
    native_busy: "另一項變更正在進行。請稍後重試。",
    write_failed: "無法儲存設定。沒有變更任何內容。",
    provider_unavailable: "Gitea在此伺服器上不可用。",
  },
  giteaAction: {
    clone_running: "正在使用此連線進行複製。請停止複製或等待其完成，然後重試。",
    helper_conflict:
      "你的Git設定已為此伺服器配置了另一個憑證助理。Habitat不會覆蓋它。",
    connection_changed: "連線已變更。頁面將重新整理。",
    native_busy: "另一項變更正在進行。請稍後重試。",
    unsupported_entry: "無法從此處變更這個tea登入。",
  },
  apple: {
    credentials_rejected:
      "Apple不接受此Apple ID和密碼。請確認你輸入的是App專用密碼，而不是Apple帳號本身的密碼。未儲存任何內容。",
    server_unreachable: "無法連線到Apple。請稍後重試。未儲存任何內容。",
    endpoint_rejected: "iCloud未提供日曆或通訊錄的地址。未儲存任何內容。",
    account_exists: "所選服務已連線。",
  },
  reuse: {
    credentials_rejected:
      "已儲存的App專用密碼不再有效。請建立新密碼並在此處輸入。未儲存任何內容。",
    account_missing: "沒有找到已儲存的App專用密碼。請在此處輸入。",
  },
  refused: "請求未被接受。沒有變更任何內容。",
  appleRemoved: "已移除Apple帳號。",
  removeUncertain:
    "沒有收到移除操作的結果。頁面將重新整理；請先檢查狀態，再決定是否重試。",
  cancelUncertain:
    "無法確認登入是否已取消。登入仍有可能完成；請在此頁面檢視情況。",
  stopElsewhere:
    "請在啟動同步的瀏覽器工作階段中停止同步。如果首次同步由伺服器自行繼續，則只能通過移除帳號來停止。",
  stopping: "正在停止同步。已複製的檔案和登入資訊會保留。",
  stopUncertain: "無法確認是否已停止。請先檢查狀態，再決定是否重試。",
  removedKept: (dirs) => `已移除。${dirs.join("和")}仍保留在你的家目錄中。`,
  removedTrashed: (dirs) => `已移除。${dirs.join("和")}已移入垃圾桶。`,
  removed: "已移除。",
  giteaCheckUnread: "未收到Gitea連線檢查的結果。",
  noReply: "沒有收到回應。頁面將重新整理；請先檢查狀態，再決定是否重試。",
  giteaDisconnected:
    "已斷開Gitea帳號。已複製的工作區仍然保留；如有需要，請同時在Gitea中移除權杖。",
  disconnectUncertain:
    "沒有收到斷開連線的結果。頁面將重新整理；請先檢查狀態，再決定是否重試。",
  listFailed: "無法獲取整合。請稍後重試。",
  reading: "正在從工具中讀取整合…",
  stale: "無法檢查狀態。目前顯示的是之前的資訊。",
});
