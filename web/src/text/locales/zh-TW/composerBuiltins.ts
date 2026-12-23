import { formatNumber, locale } from "../../../i18n";
import { composerBuiltinsText } from "../../composerBuiltins";

export default locale("zh-TW", composerBuiltinsText, {
  compact: "將較早的訊息整理成摘要，釋出對話的上下文空間。",
  new: "在這個工作區開啟新對話。",
  reload: "重新讀取Pi的技能、擴充功能和指示。",
  reloadBusy: "代理等待你的訊息時才能重新載入。",
  reloadPending: "Pi正在重新載入…",
  reloadStopped: "Pi沒有在這個對話中執行。",
  reloadTrust: "Habitat無法確認這個工作區是否受信任。請開始新對話。",
  reloadUnavailable: "Pi沒有重新載入。你可以重試。",
  reloadUnknown: "Habitat無法確認Pi是否已重新載入。",
  reloadJobs: "要重新載入Pi嗎？",
  reloadJobsDetail: "執行中的背景工作會停止。這個對話會保持開啟。",
  reloadConfirm: "停止背景工作並重新載入",
  reloadCancel: "取消",
  busy: "代理等待你的訊息時才能壓縮。",
  compacting: "代理已經在壓縮對話。",
  unavailable: "目前無法壓縮。",
  instructionsLong: (limit) =>
    `請將摘要指示縮短到最多${formatNumber(limit)}個字元。`,
  instructionsInvalid: "請移除摘要指示中看不見的控制字元。",
});
