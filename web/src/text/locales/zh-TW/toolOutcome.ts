import { locale } from "../../../i18n";
import { toolOutcomeActionText, toolOutcomeText } from "../../toolOutcome";

export default locale("zh-TW", toolOutcomeText, {
  microsoft_not_allowed:
    "你的設定不允許代理執行這項操作，因此沒有向Microsoft傳送任何要求。",
  microsoft_not_granted:
    "你的組織沒有在Microsoft中授予這項權限，因此沒有傳送任何要求。",
  microsoft_sign_in_required:
    "你需要重新登入Microsoft，因此沒有向Microsoft傳送任何要求。",
  microsoft_write_unknown:
    "Microsoft沒有確認這項變更。變更可能已經生效。請先檢查結果，再決定是否重試。",
  microsoft_read_failed: "沒有從Microsoft讀取到結果。",
  microsoft_start_failed:
    "無法啟動Microsoft工具。請在「整合」中檢查帳號的連線。",
  microsoft_queue_full: "Microsoft連線的要求佇列已滿。",
  signal_delivery_unknown:
    "Signal沒有確認訊息是否已傳送。請先檢查訊息，再決定是否重新傳送。",
  whatsapp_delivery_unknown:
    "WhatsApp沒有確認訊息是否已傳送。請先檢查訊息，再決定是否重新傳送。",
});

locale("zh-TW", toolOutcomeActionText, {
  microsoft_not_allowed: "變更設定",
  microsoft_not_granted: "檢視連線",
  microsoft_sign_in_required: "重新登入",
});
