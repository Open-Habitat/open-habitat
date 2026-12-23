import { locale } from "../../../i18n";
import { instructionsEditorText } from "../../instructionsEditor";

export default locale("zh-CN", instructionsEditorText, {
  preview: "预览",
  edit: "编辑",
  tabs: "视图",
  save: "保存",
  saving: "正在保存",
  cancel: "取消",
  unsaved: "有未保存的更改",
  saved: "已保存",
  rawLabel: "Markdown文本格式的指令",
  rawHint: "纯文本。#表示标题，-表示列表项。",
  kept: "未更改",
  added: "新增",
  mergedTitle: "你编辑期间，指令发生了变化。",
  mergedLead: (n) =>
    n === 1
      ? "另一处更改现已并入你的文本。目前尚未保存：请检查后重新保存。"
      : `另外${n}处更改现已并入你的文本。目前尚未保存：请检查后重新保存。`,
  conflictLead: "同一部分在别处也有更改。请先选择保留哪一个。",
  conflictBlocks: "请先选择保留哪一个。",
});
