import { locale } from "../../../i18n";
import { recapCardText } from "../../recapCard";

export default locale("zh-TW", recapCardText, {
  failures: {
    no_message: "這個對話還沒有訊息。",
    no_model: "找不到已登入且可用來產生進展摘要的模型。",
    model_interactive_only:
      "沒有產生進展摘要：這個模型只能用於對話。你可以在「設定 › AI」中為進展摘要另外選擇模型。",
    capability_off: "沒有產生進展摘要：本站規則已暫停使用此模型。",
    model_error: "模型沒有回應進展摘要的要求。",
    model_timeout: "模型沒有及時回應。",
    model_incomplete: "模型的回覆不完整。",
    invalid_response: "無法從模型的回覆產生進展摘要。",
    superseded: "進展摘要完成前，對話又有了新內容。",
    busy: "上一份進展摘要還在產生中。",
    write_failed: "無法將進展摘要儲存到對話中。",
    history_unavailable: "無法讀取對話的歷史記錄。",
    command_unavailable: "代理沒有提供進展摘要功能。",
    controller_unavailable: "產生進展摘要時，與代理的連線中斷。",
    outcome_unknown: "代理沒有回報進展摘要的結果。",
    not_written: "進展摘要沒有儲存到對話中。",
  },
  timeoutAction:
    "請稍後再試。如果一直發生，請在「設定」中為進展摘要選擇更快的模型。",
  unavailable: "無法使用連線或控制功能。",
  pending: "正在產生進展摘要。",
  label: "對話的進展摘要",
  heading: "進展摘要",
  refresh: "更新進展摘要",
  create: "產生進展摘要",
  settings: "進展摘要設定",
  dismiss: "關閉進展摘要",
  creating: "正在產生進展摘要",
  next: "下一步",
  empty: "繼續之前，可以先產生一份簡短的進展摘要。",
  unverifiable: "無法檢查進展摘要。請重新載入頁面。",
  uncertain: "無法確認進展摘要是否已產生。請重新載入頁面查看。",
  failed: "無法產生進展摘要。",
  retry: "請重試。",
});
