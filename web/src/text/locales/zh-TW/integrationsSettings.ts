import { locale } from "../../../i18n";
import { integrationsSettingsText } from "../../integrationsSettings";

export default locale("zh-TW", integrationsSettingsText, {
  refusals: {
    imap_credentials_rejected:
      "收信伺服器（IMAP）未接受使用者名稱或密碼。未儲存任何變更。",
    imap_server_unreachable:
      "收信伺服器（IMAP）無法連線。請檢查伺服器名稱、連接埠和安全設定。未儲存任何變更。",
    smtp_credentials_rejected:
      "寄信伺服器（SMTP）未接受使用者名稱或密碼。未儲存任何變更。",
    smtp_server_unreachable:
      "寄信伺服器（SMTP）無法連線。請檢查伺服器名稱、連接埠和安全設定。未儲存任何變更。",
    credentials_rejected:
      "伺服器不接受這組使用者名稱或密碼。沒有儲存任何內容。",
    server_unreachable:
      "無法連線到伺服器。請檢查伺服器的名稱、連接埠和安全性設定。沒有儲存任何內容。",
    endpoint_rejected:
      "在這個DAV網址找不到日曆或聯絡人，或是伺服器重新導向到另一個網域。請檢查網址。沒有儲存任何內容。",
    account_exists: "這個帳號已經連接。",
    account_missing: "這個帳號已不存在。頁面會重新整理。",
    capability_off: "本站規則不允許使用這類帳號。未儲存任何內容。",
    provider_unavailable: "此伺服器無法使用這項整合。",
    level_unavailable:
      "此伺服器無法使用這個等級。請選擇其他等級，或要求管理員啟用。",
    redirect_invalid: "這不是登入結束時的網址。請貼上網址列中的完整網址。",
    quota_insufficient: "你的家目錄已經放不下所選的資料夾。請減少一個。",
    attempt_active: "登入或第一次同步正在進行中。請等它結束。",
    attempt_not_found: "這次登入已失效。請重新開始。",
    organisation_unavailable: "此伺服器不允許這個組織。請洽詢伺服器管理員。",
    organisation_required:
      "這個位址在多個組織中都已連接。請重新載入頁面，再從卡片重試。",
  },
  orgUnavailable: (label) => `此伺服器不允許${label}。請洽詢伺服器管理員。`,
  gitea: {
    invalid_address: "請輸入伺服器的HTTPS網址，例如https://git.example.org。",
    forbidden_destination: "無法連線到這個位址。請輸入Gitea伺服器本身的網址。",
    unreachable:
      "伺服器沒有回應。請檢查網址，以及Habitat到該伺服器的網路連線。",
    tls_untrusted:
      "無法驗證伺服器的TLS憑證。管理員必須將它的憑證授權單位加入信任清單。",
    redirect_refused: "伺服器重新導向到另一個位址。請輸入Gitea最終的網址。",
    not_gitea: "這個位址沒有Gitea回應。請檢查網址，以及是否需要加上路徑。",
    invalid_token: "權杖含有存取權杖不會出現的字元。請重新複製。",
    token_rejected: "權杖遭到拒絕。請到Gitea檢查權杖和它的讀取權限。",
    insufficient_scope:
      "權杖缺少使用者資料或程式碼儲存庫的讀取權限。請授予read:user和write:repository。",
    account_mismatch: "權杖所屬的Gitea帳號與此連線的帳號不同。",
    connection_exists: "這個Gitea帳號或權杖已經連接。",
    native_conflict: "tea的設定中已有同名或重複的登入。請用tea處理。",
    connection_changed: "連線已變更。頁面會重新整理。",
    native_busy: "另一項變更正在進行中。請稍後再試。",
    write_failed: "無法儲存設定。沒有任何變更。",
    provider_unavailable: "此伺服器無法使用Gitea。",
  },
  giteaAction: {
    clone_running:
      "正在透過此連線複製儲存庫。請停止複製或等它完成，然後再試一次。",
    helper_conflict:
      "你的Git設定已為此伺服器指定另一個憑證輔助程式。Habitat不會覆寫它。",
    connection_changed: "連線已變更。頁面會重新整理。",
    native_busy: "另一項變更正在進行中。請稍後再試。",
    unsupported_entry: "無法從這裡變更這筆tea登入。",
  },
  apple: {
    credentials_rejected:
      "Apple不接受這組Apple ID和密碼。請確認你輸入的是App專用密碼，而不是Apple帳號本身的密碼。沒有儲存任何內容。",
    server_unreachable: "無法連線到Apple。請稍後再試。沒有儲存任何內容。",
    endpoint_rejected: "iCloud沒有提供日曆或聯絡人的位址。沒有儲存任何內容。",
    account_exists: "所選的服務已經連接。",
  },
  reuse: {
    credentials_rejected:
      "已儲存的App專用密碼已失效。請建立新的密碼並在這裡輸入。沒有儲存任何內容。",
    account_missing: "找不到已儲存的App專用密碼。請在這裡輸入。",
  },
  refused: "請求未獲接受。沒有任何變更。",
  appleRemoved: "已移除Apple帳號。",
  removeUncertain: "沒有收到移除的結果。頁面會重新整理，請先檢查狀態再重試。",
  cancelUncertain:
    "無法確認登入是否已取消。登入仍有可能完成，請在這個頁面查看狀況。",
  stopElsewhere:
    "請在當初開始同步的瀏覽器工作階段中停止同步。如果第一次同步由伺服器自行繼續，只能移除帳號來停止。",
  stopping: "正在停止同步。已複製的檔案和登入會保留。",
  stopUncertain: "無法確認是否已停止。請先檢查狀態再重試。",
  removedKept: (dirs) => `已移除。${dirs.join("和")}仍留在你的家目錄。`,
  removedTrashed: (dirs) => `已移除。${dirs.join("和")}已移到垃圾桶。`,
  removed: "已移除。",
  giteaCheckUnread: "沒有收到Gitea連線檢查的結果。",
  noReply: "沒有收到回應。頁面會重新整理，請先檢查狀態再重試。",
  giteaDisconnected:
    "已中斷連線Gitea帳號。已複製（clone）的工作區會保留；如有需要，也請到Gitea移除權杖。",
  disconnectUncertain:
    "沒有收到中斷連線的結果。頁面會重新整理，請先檢查狀態再重試。",
  listFailed: "無法取得整合。請稍後再試。",
  reading: "正在從工具中讀取整合…",
  stale: "無法檢查狀態。目前顯示先前的資訊。",
});
