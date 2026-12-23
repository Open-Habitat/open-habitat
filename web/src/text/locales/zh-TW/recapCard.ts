import { locale } from "../../../i18n";
import { recapCardText } from "../../recapCard";

export default locale("zh-TW", recapCardText, {
  failures: {
    no_message: "此對話還沒有訊息。",
    no_model: "沒有找到可用於生成進展摘要的已登入模型。",
    model_interactive_only:
      "未生成進展摘要：此模型僅用於對話。你可以在AI設定中為進展摘要另選模型。",
    model_error: "模型沒有回應生成進展摘要的請求。",
    model_timeout: "模型沒有及時回應。",
    model_incomplete: "模型的回覆不完整。",
    invalid_response: "無法根據模型的回覆生成進展摘要。",
    superseded: "進展摘要完成之前，對話又有了新內容。",
    busy: "上一份進展摘要仍在生成。",
    write_failed: "未能將進展摘要儲存到對話中。",
    history_unavailable: "無法讀取對話的歷史記錄。",
    command_unavailable: "代理沒有提供進展摘要功能。",
    controller_unavailable: "生成進展摘要時，與代理的連線中斷。",
    outcome_unknown: "代理沒有報告進展摘要的結果。",
    not_written: "進展摘要沒有儲存到對話中。",
  },
  timeoutAction:
    "請稍後重試。如果反覆出現，請在設定中為進展摘要選擇更快的模型。",
  unavailable: "連線或控制功能不可用。",
  pending: "正在生成進展摘要。",
  label: "對話的進展摘要",
  heading: "進展摘要",
  refresh: "重新整理進展摘要",
  create: "生成進展摘要",
  settings: "進展摘要設定",
  dismiss: "關閉進展摘要",
  creating: "正在生成進展摘要",
  next: "下一步",
  empty: "繼續之前，可以先生成一份簡短的進展摘要。",
  unverifiable: "無法檢查進展摘要。請重新載入頁面。",
  uncertain: "無法確定進展摘要是否已生成。請重新載入頁面檢視。",
  failed: "未能生成進展摘要。",
  retry: "請重試。",
});
