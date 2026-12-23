import { locale } from "../../../i18n";
import { previewPaneText } from "../../previewPane";

export default locale("zh-TW", previewPaneText, {
  nothingSelected: "未選擇任何內容。",
  source: "來源",
  runsAtOnce: "選擇後立即執行。不會向代理傳送任何內容。",
  terminalOnly:
    "此擴充功能指令會在代理的終端機中開啟選單，因此無法在瀏覽器中執行。",
  addsSkill: "新增到訊息開頭。傳送訊息後，代理會載入該技能。",
  addsPrompt: "新增到訊息開頭。傳送訊息後，代理會展開該模板。",
  addsCommand: "新增到訊息開頭。傳送訊息後，代理會執行該指令。",
  previewFailed: "無法載入預覽。",
  reading: "正在讀取…",
  binary: "二進位制檔案：無法預覽。",
  changedState: "已變更：自上次提交以來的變更。",
  untrackedState: "新檔案，尚未納入Git。",
  changedBeneath: (n) => `${n}個檔案已變更`,
  emptyFolder: "資料夾為空。",
});
