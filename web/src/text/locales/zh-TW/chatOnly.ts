import { locale } from "../../../i18n";
import { chatOnlyText } from "../../chatOnly";

export default locale("zh-TW", chatOnlyText, {
  mark: "僅限對話",
  showLimit: (plan) => `顯示限制：${plan}`,
  limit: "不能用於排程執行、工作代理，也不能在背景產生圖示和進展摘要。",
  uses: "此方案的適用範圍",
  chat: "你親自參與的對話",
  schedules: "不能用於排程執行，包括「立即執行」",
  workers: "不能用於工作代理或協助代理的自動回合",
  helpers: "不能在背景產生圖示或進展摘要",
  next: (model) =>
    `這個對話的下一則訊息會由${model}回覆。你的預設模型、排程和執行中的工作都維持不變。`,
  modelWithMark: (label) => `${label} · 僅限對話`,
});
