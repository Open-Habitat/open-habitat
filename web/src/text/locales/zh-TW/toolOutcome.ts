import { locale } from "../../../i18n";
import { toolOutcomeText } from "../../toolOutcome";

export default locale("zh-TW", toolOutcomeText, {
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
