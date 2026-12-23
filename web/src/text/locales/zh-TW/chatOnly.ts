import { locale } from "../../../i18n";
import { chatOnlyText } from "../../chatOnly";

export default locale("zh-TW", chatOnlyText, {
  mark: "僅限對話",
  showLimit: (plan) => `顯示限制：${plan}`,
  limit: "不能用於排程執行、工作代理，也不能用於背景生成圖示和進展摘要。",
  uses: "此訂閱的適用範圍",
  chat: "你親自參與的對話",
  schedules: "不能用於排程執行，包括「立即執行」",
  workers: "不能用於工作代理或協助代理的自動回合",
  helpers: "不能用於背景生成圖示或進展摘要",
  next: (model) =>
    `${model}將回復此對話中的下一則訊息。你的預設模型、排程和正在進行的工作保持不變。`,
  modelWithMark: (label) => `${label} · 僅限對話`,
});
