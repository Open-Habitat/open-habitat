import { locale } from "../../../i18n";
import { contextRingText } from "../../contextRing";

export default locale("zh-TW", contextRingText, {
  percent: (p) => `${p}%`,
  compacting: "Pi正在將較早的歷史記錄整理成摘要。完成後，對話就會繼續。",
  edited: "Pi編輯了對話的上下文。Pi下次回覆時會提供新的數字。",
  after: "歷史記錄已整理成摘要。Pi下次回覆時會提供新的數字。",
  noWindow: (tokens) =>
    `已使用${tokens}個token。不知道模型的上下文大小，因此無法計算比例。`,
  compactsAt: (percent) =>
    `用量達到約${percent}時，Pi會將較早的歷史記錄整理成摘要。`,
  autoOff: "自動壓縮已關閉。",
  usage: (percent, tokens, window) =>
    `上下文${percent}：${tokens} / ${window}個token。`,
  compactingValue: "壓縮中",
  back: "返回對話。",
  open: "開啟上下文明細。",
});
