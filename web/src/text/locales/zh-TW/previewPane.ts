import { locale } from "../../../i18n";
import { previewPaneText } from "../../previewPane";

export default locale("zh-TW", previewPaneText, {
  nothingSelected: "尚未選擇任何項目。",
  source: "來源",
  runsAtOnce: "選擇後立即執行。不會傳送任何內容給代理。",
  terminalOnly:
    "這個擴充功能指令會在代理的終端機中開啟選單，因此無法在瀏覽器中執行。",
  addsSkill: "會加在訊息開頭。傳送訊息後，代理會載入這項技能。",
  addsPrompt: "會加在訊息開頭。傳送訊息後，代理會展開這個範本。",
  addsCommand: "會加在訊息開頭。傳送訊息後，代理會執行這個指令。",
  previewFailed: "無法載入預覽。",
  reading: "正在讀取…",
  binary: "二進位檔案：無法預覽。",
  changedState: "已變更：上次提交之後的變更。",
  untrackedState: "新檔案，尚未加入Git。",
  changedBeneath: (n) => `${n}個已變更的檔案`,
  emptyFolder: "資料夾是空的。",
});
