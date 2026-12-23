import { locale } from "../../../i18n";
import { startHereText } from "../../startHere";

export default locale("zh-TW", startHereText, {
  unreadable: "無法讀取起始頁。",
  retry: "重試",
  needsUpdateTitle: "起始頁需要更新",
  needsUpdate: "請代理更新起始頁，或用自己的話繼續。",
  whatToDo: "你想做什麼？",
  goalHint: "選擇目標後，請求內容會填入訊息輸入框。你也可以直接寫訊息給代理。",
  create: "請代理為此工作區建立起始頁。",
  introNeedsUpdate: "更新工作區簡介，以及可以在這裡做什麼的建議。",
  introAbsent: "在這裡建立起始頁，介紹工作區並協助你開始使用。",
  updatePage: "更新起始頁",
  createPage: "建立起始頁",
  pageLabel: "起始頁",
  showLess: "顯示較少",
  showAll: "顯示完整簡介",
  introGoalHint: (newHint) =>
    `選擇目標會開始新對話，並備妥請求內容。${newHint}`,
  newHint: "如需空白對話，請使用+。",
});
