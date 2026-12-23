import { locale } from "../../../i18n";
import { piBlocksText } from "../../piBlocks";

export default locale("zh-TW", piBlocksText, {
  states: {
    forming: "正在準備呼叫…",
    called: "等待執行",
    running: "正在執行",
    succeeded: "已完成",
    failed: "失敗",
    cancelled: "已中斷",
    unknown: "狀態未知",
  },
  failed: "代理報告了工具錯誤。",
  announcement: (name, state, duration) =>
    `${name}：${state}。用時${duration}。`,
});
