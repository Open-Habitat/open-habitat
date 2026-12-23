import { locale } from "../../../i18n";
import { browserEditorText } from "../../browserEditor";

export default locale("zh-TW", browserEditorText, {
  saving: "正在儲存",
  pending: (agent, n) => `${agent ? "代理" : "磁碟上"}的${n}處變更待合入`,
  conflicts: (n) => `已修改 · ${n}處衝突`,
  imported: (agent, n) =>
    `已修改 · 已合入${agent ? "代理" : "磁碟上"}的${n}處變更`,
  undone: (agent) => `已修改 · 不含${agent ? "代理" : "磁碟上"}的變更`,
  modified: "已修改",
  importNowHint: "立即合入；否則會在你停止輸入後合入這些變更",
  importNow: "立即合入",
  undoImport: "撤銷合入",
  reimport: "重新合入",
  chooseFile: "選擇檔案",
  view: "檢視",
  text: "文本",
  backToText: "返回文本 · Esc",
  views: {
    markdown: "預覽",
    yaml: "預覽",
    table: "表格",
    image: "圖片",
    page: "頁面",
  },
  saveReplaceAgent: "儲存並替換代理的版本",
  saveReplaceDisk: "儲存並替換磁碟上的版本",
  save: "儲存",
  saveWith: (keys) => `儲存 · ${keys}`,
  saveWaits: (n, agent) =>
    `暫時無法儲存：請為${n === 1 ? "衝突行" : `${n}個衝突行`}選擇「你的版本」、「${agent ? "代理的版本" : "磁碟上的版本"}」或「兩者都保留」。`,
  loadingEditor: "正在載入文本編輯器",
  loadingPreview: "正在載入預覽",
  openHint: "從檔案選擇器或對話中的連結開啟文本檔案。",
  discardReload: "放棄變更並重新載入",
});
