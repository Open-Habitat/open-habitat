import { locale } from "../../../i18n";
import { contextRingText } from "../../contextRing";

export default locale("zh-TW", contextRingText, {
  percent: (p) => `${p}%`,
  compacting: "Pi正在將較早的歷史記錄壓縮為摘要。壓縮完成後，對話會繼續。",
  edited: "Pi編輯了對話的上下文。Pi下次回覆時會更新數值。",
  after: "歷史記錄已壓縮。Pi下次回覆時會更新數值。",
  noWindow: (tokens) =>
    `已使用${tokens}個token。模型的上下文視窗大小未知，因此無法計算佔比。`,
  compactsAt: (percent) => `占用約${percent}時，Pi會壓縮較早的歷史記錄。`,
  autoOff: "自動壓縮已關閉。",
  usage: (percent, tokens, window) =>
    `上下文${percent}：${tokens} / ${window}個token。`,
  compactingValue: "正在壓縮",
  back: "返回對話。",
  open: "開啟上下文明細。",
});
