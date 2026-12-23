import { locale } from "../../../i18n";
import { piBlocksText } from "../../piBlocks";

export default locale("zh-TW", piBlocksText, {
  states: {
    forming: "正在準備呼叫…",
    called: "等待執行",
    running: "執行中",
    succeeded: "完成",
    failed: "失敗",
    cancelled: "已中斷",
    unknown: "狀態不明",
  },
  failed: "代理回報工具發生錯誤。",
  announcement: (name, state, duration) =>
    `${name}：${state}。耗時${duration}。`,
});
