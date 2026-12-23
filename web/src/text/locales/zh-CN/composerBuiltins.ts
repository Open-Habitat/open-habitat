import { formatNumber, locale } from "../../../i18n";
import { composerBuiltinsText } from "../../composerBuiltins";

export default locale("zh-CN", composerBuiltinsText, {
  compact: "将较早的消息压缩为摘要，释放对话的上下文空间。",
  new: "在此工作区中新建对话。",
  reload: "重新读取Pi的技能、扩展和指令。",
  reloadBusy: "智能体等待你的消息时才能重新加载。",
  reloadPending: "Pi正在重新加载…",
  reloadStopped: "Pi没有在此对话中运行。",
  reloadTrust: "Habitat无法验证此工作区是否受信任。请新建对话。",
  reloadUnavailable: "Pi未能重新加载。你可以重试。",
  reloadUnknown: "Habitat无法确认Pi是否已重新加载。",
  reloadJobs: "要重新加载Pi吗？",
  reloadJobsDetail: "正在运行的后台任务会停止。此对话会保留。",
  reloadConfirm: "停止后台任务并重新加载",
  reloadCancel: "取消",
  busy: "智能体等待你的消息时才能压缩。",
  compacting: "智能体已经在压缩对话。",
  unavailable: "目前无法压缩。",
  instructionsLong: (limit) =>
    `请将摘要指令缩短到最多${formatNumber(limit)}个字符。`,
  instructionsInvalid: "请从摘要指令中删除不可见的控制字符。",
});
