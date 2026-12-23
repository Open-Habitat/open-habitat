import { locale } from "../../../i18n";
import { browserEditorText } from "../../browserEditor";

export default locale("zh-CN", browserEditorText, {
  saving: "正在保存",
  pending: (agent, n) => `${agent ? "智能体" : "磁盘上"}的${n}处更改待合入`,
  conflicts: (n) => `已修改 · ${n}处冲突`,
  imported: (agent, n) =>
    `已修改 · 已合入${agent ? "智能体" : "磁盘上"}的${n}处更改`,
  undone: (agent) => `已修改 · 不含${agent ? "智能体" : "磁盘上"}的更改`,
  modified: "已修改",
  importNowHint: "立即合入；否则会在你停止输入后合入这些更改",
  importNow: "立即合入",
  undoImport: "撤销合入",
  reimport: "重新合入",
  chooseFile: "选择文件",
  view: "视图",
  text: "文本",
  backToText: "返回文本 · Esc",
  views: {
    markdown: "预览",
    yaml: "预览",
    table: "表格",
    image: "图片",
    page: "页面",
  },
  saveReplaceAgent: "保存并替换智能体的版本",
  saveReplaceDisk: "保存并替换磁盘上的版本",
  save: "保存",
  saveWith: (keys) => `保存 · ${keys}`,
  saveWaits: (n, agent) =>
    `暂时无法保存：请为${n === 1 ? "冲突行" : `${n}个冲突行`}选择“你的版本”、“${agent ? "智能体的版本" : "磁盘上的版本"}”或“两者都保留”。`,
  loadingEditor: "正在加载文本编辑器",
  loadingPreview: "正在加载预览",
  openHint: "从文件选择器或对话中的链接打开文本文件。",
  discardReload: "放弃更改并重新加载",
});
