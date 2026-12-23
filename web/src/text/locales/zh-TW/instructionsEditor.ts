import { locale } from "../../../i18n";
import { instructionsEditorText } from "../../instructionsEditor";

export default locale("zh-TW", instructionsEditorText, {
  preview: "預覽",
  edit: "編輯",
  tabs: "檢視",
  save: "儲存",
  saving: "正在儲存",
  cancel: "取消",
  unsaved: "有未儲存的變更",
  saved: "已儲存",
  rawLabel: "Markdown文本格式的指令",
  rawHint: "純文本。#表示標題，-表示列表項。",
  kept: "未變更",
  added: "新增",
  mergedTitle: "你編輯期間，指令發生了變化。",
  mergedLead: (n) =>
    n === 1
      ? "另一處變更現已併入你的文本。目前尚未儲存：請檢查後重新儲存。"
      : `另外${n}處變更現已併入你的文本。目前尚未儲存：請檢查後重新儲存。`,
  conflictLead: "同一部分在別處也有變更。請先選擇保留哪一個。",
  conflictBlocks: "請先選擇保留哪一個。",
});
