import { locale } from "../../../i18n";
import { startHereText } from "../../startHere";

export default locale("zh-TW", startHereText, {
  unreadable: "無法讀取起始頁。",
  retry: "重試",
  needsUpdateTitle: "起始頁需要更新",
  needsUpdate: "請讓代理更新起始頁，或用自己的話繼續。",
  whatToDo: "你想做什麼？",
  goalHint:
    "選擇目標後，系統會在訊息輸入框中為你寫好請求。你也可以直接給代理寫訊息。",
  create: "讓代理為此工作區建立起始頁。",
  introNeedsUpdate: "更新工作區簡介，以及可在此處做什麼的建議。",
  introAbsent: "在此建立起始頁，介紹工作區並幫助你快速上手。",
  updatePage: "更新起始頁",
  createPage: "建立起始頁",
  pageLabel: "起始頁",
  showLess: "收起",
  showAll: "顯示完整簡介",
  introGoalHint: (newHint) =>
    `選擇目標會新增一個對話，並預先寫好請求。${newHint}`,
  newHint: "如需空白對話，請使用+。",
});
