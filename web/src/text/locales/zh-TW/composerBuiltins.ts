import { formatNumber, locale } from "../../../i18n";
import { composerBuiltinsText } from "../../composerBuiltins";

export default locale("zh-TW", composerBuiltinsText, {
  compact: "將較早的訊息壓縮為摘要，釋放對話的上下文空間。",
  new: "在此工作區中新對話。",
  reload: "重新讀取Pi的技能、擴充功能和指令。",
  reloadBusy: "代理等待你的訊息時才能重新載入。",
  reloadPending: "Pi正在重新載入…",
  reloadStopped: "Pi沒有在此對話中執行。",
  reloadTrust: "Habitat無法驗證此工作區是否受信任。請新對話。",
  reloadUnavailable: "Pi未能重新載入。你可以重試。",
  reloadUnknown: "Habitat無法確認Pi是否已重新載入。",
  reloadJobs: "要重新載入Pi嗎？",
  reloadJobsDetail: "正在執行的背景任務會停止。此對話會保留。",
  reloadConfirm: "停止任務並重新載入",
  reloadCancel: "取消",
  busy: "代理等待你的訊息時才能壓縮。",
  compacting: "代理已經在壓縮對話。",
  unavailable: "目前無法壓縮。",
  instructionsLong: (limit) =>
    `請將摘要指令縮短到最多${formatNumber(limit)}個字元。`,
  instructionsInvalid: "請從摘要指令中刪除不可見的控制字元。",
});
