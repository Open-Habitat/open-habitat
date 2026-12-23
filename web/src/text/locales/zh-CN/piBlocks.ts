import { locale } from "../../../i18n";
import { piBlocksText } from "../../piBlocks";

export default locale("zh-CN", piBlocksText, {
  states: {
    forming: "正在准备调用…",
    called: "等待运行",
    running: "正在运行",
    succeeded: "已完成",
    failed: "失败",
    cancelled: "已中断",
    unknown: "状态未知",
  },
  failed: "智能体报告了工具错误。",
  announcement: (name, state, duration) =>
    `${name}：${state}。用时${duration}。`,
});
