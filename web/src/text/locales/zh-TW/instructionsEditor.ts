import { locale } from "../../../i18n";
import { instructionsEditorText } from "../../instructionsEditor";

export default locale("zh-TW", instructionsEditorText, {
  preview: "預覽",
  edit: "編輯",
  tabs: "檢視",
  save: "儲存",
  saving: "正在儲存",
  cancel: "取消",
  unsaved: "有尚未儲存的變更",
  saved: "已儲存",
  rawLabel: "Markdown格式的指示",
  rawHint: "純文字。以#開頭是標題，以-開頭是清單項目。",
  kept: "未變更",
  added: "新增",
  mergedTitle: "你編輯時，指示已在其他地方變更。",
  mergedLead: (n) =>
    n === 1
      ? "另一處變更已併入你的文字。目前尚未儲存：請檢查後再儲存一次。"
      : `另外${n}處變更已併入你的文字。目前尚未儲存：請檢查後再儲存一次。`,
  conflictLead: "同一部分在其他地方也有變更。請先選擇要保留的內容。",
  conflictBlocks: "請先選擇要保留的內容。",
});
