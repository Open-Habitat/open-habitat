import { locale } from "../../../i18n";
import { contextRingText } from "../../contextRing";

export default locale("zh-CN", contextRingText, {
  percent: (p) => `${p}%`,
  compacting: "Pi正在将较早的历史记录压缩为摘要。压缩完成后，对话会继续。",
  edited: "Pi编辑了对话的上下文。Pi下次回复时会更新数值。",
  after: "历史记录已压缩。Pi下次回复时会更新数值。",
  noWindow: (tokens) =>
    `已使用${tokens}个token。模型的上下文窗口大小未知，因此无法计算占比。`,
  compactsAt: (percent) => `占用约${percent}时，Pi会压缩较早的历史记录。`,
  autoOff: "自动压缩已关闭。",
  usage: (percent, tokens, window) =>
    `上下文${percent}：${tokens} / ${window}个token。`,
  compactingValue: "正在压缩",
  back: "返回对话。",
  open: "打开上下文明细。",
});
