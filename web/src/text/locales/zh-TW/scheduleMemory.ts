import { locale } from "../../../i18n";
import { scheduleMemoryText } from "../../scheduleMemory";

export default locale("zh-TW", scheduleMemoryText, {
  title: "早期對話筆記",
  lead: "這是代理程式記住的內容。原始訊息仍保留在對話中。",
  empty: "筆記中沒有項目。",
  shortTail: "代理程式的記憶中逐字保留的內容不到三天。",
  noRoom: "沒能為一次一般執行騰出足夠空間。",
  limit: {
    cost: () => "為了避免早期訊息讓後續執行費用太高，縮短了記憶。",
    route_headroom: (model) =>
      model
        ? `模型 ${model} 需要為下次執行留出空間。`
        : "模型需要為下次執行留出空間。",
    run_forecast: (model) =>
      model
        ? `根據以往執行的大小，在 ${model} 中為下次執行留出了空間。`
        : "根據以往執行的大小，為下次執行留出了空間。",
  },
  source: (number, date) => (date ? `原文（${date}）` : `原始項目 ${number}`),
  entryMissing: "無法開啟原始項目。",
  corrected: "你已更正",
  correct: "更正",
  remove: "移除",
  correctPrompt: "更正代理程式記住的內容",
  removePrompt: "從代理程式的筆記中移除這項內容？原始訊息會保留。",
  save: "儲存更正",
  cancel: "取消",
  result: {
    saved: "已儲存更正。",
    stale: "筆記已變更。請先開啟最新筆記再更正。",
    busy: "代理程式正忙。請等它有空時再試。",
    failed: "無法變更筆記。",
    uncertain: "無法確認變更。請檢查筆記後再試。",
  },
  share: "受邀的人可以看到以往的排程報告。下次執行將從新的私人對話開始。",
  ownerModelUnavailable: (model) => `無法使用 ${model}。你的訊息尚未傳送。`,
});
