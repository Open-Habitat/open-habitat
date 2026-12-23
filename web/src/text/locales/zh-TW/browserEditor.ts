import { locale } from "../../../i18n";
import { browserEditorText } from "../../browserEditor";

export default locale("zh-TW", browserEditorText, {
  saving: "正在儲存",
  pending: (agent, n) => `${agent ? "代理" : "磁碟上"}有${n}處變更待併入`,
  conflicts: (n) => `已修改 · ${n}處衝突`,
  imported: (agent, n) =>
    `已修改 · 已併入${agent ? "代理" : "磁碟上"}的${n}處變更`,
  undone: (agent) => `已修改 · 不含${agent ? "代理" : "磁碟上"}的變更`,
  modified: "已修改",
  importNowHint: "立即併入；否則會等你停止輸入後再併入",
  importNow: "立即併入",
  undoImport: "復原",
  reimport: "重新併入",
  chooseFile: "選擇檔案",
  view: "檢視",
  text: "文字",
  backToText: "返回文字 · Esc",
  views: {
    markdown: "預覽",
    yaml: "預覽",
    table: "表格",
    image: "圖片",
    page: "頁面",
  },
  saveReplaceAgent: "儲存並取代代理的版本",
  saveReplaceDisk: "儲存並取代磁碟上的版本",
  save: "儲存",
  saveWith: (keys) => `儲存 · ${keys}`,
  saveWaits: (n, agent) =>
    `還不能儲存：請先為${n === 1 ? "有衝突的那一行" : `${n}行衝突`}選擇「你的版本」、「${agent ? "代理的版本" : "磁碟上的版本"}」或「兩者都保留」。`,
  loadingEditor: "正在載入文字編輯器",
  loadingPreview: "正在載入預覽",
  openHint: "從檔案選擇器或對話中的連結開啟文字檔。",
  discardReload: "捨棄變更並重新載入",
});
