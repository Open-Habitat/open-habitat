import { locale } from "../../../i18n";
import { browserDocumentText } from "../../browserDocument";

export default locale("zh-CN", browserDocumentText, {
  leaveConflict: (file, agent) =>
    agent
      ? `智能体修改了${file}中的同一处内容。你的文本会保留在编辑器中，直到你将其放弃。`
      : `${file}中的同一处内容已在别处被修改。你的文本会保留在编辑器中，直到你将其放弃。`,
  unsupported: "不支持该文件的类型、字符编码或保护元数据。",
  tooLarge: "文件过大。大小上限为1 MiB。",
  imageTooLarge: "图片过大。大小上限为32 MiB。",
  unreadable: (file) => `无法从工作区打开${file}。`,
  savedMerged: (agent) =>
    `已保存。文件现在同时包含你的更改和${agent ? "智能体的更改" : "磁盘上的更改"}。`,
  savedReplacedAgent: (n, noted) =>
    `已保存。智能体的${n}处更改已被你的文本替换${noted ? "；对话中对此留有记录" : ""}。`,
  savedReplacedDisk: (n) => `已保存。磁盘上的${n}处更改已被你的文本替换。`,
  noSaveReply: "没有收到保存操作的响应。你的文本未写入磁盘，仍保留在编辑器中。",
  saveUnknown:
    "无法确认是否已保存。你的文本会保留。当你返回此窗口时，将重新检查文件。",
  invalidText: "文本包含无法保存的字符。",
  saveFailed: "保存失败。你的文本会保留。",
  keptChanging:
    "保存期间，磁盘上的文件多次发生更改。你的文本会保留；请稍后重试。",
});
