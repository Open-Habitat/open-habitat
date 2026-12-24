import { locale } from "../../../i18n";
import { siteTextCopy } from "../../siteText";

export default locale("zh-TW", siteTextCopy, {
  title: "網站規則",
  limit: "這段文字用來引導使用者和代理，不會偵測或封鎖任何內容。",
  introduction:
    "這是管理員為此網站所有人撰寫的內容。Habitat隨附的Pi代理，其指示中也包含相同的文字。",
  beforeOwn: "在你自己的指示之前",
  acknowledge: "我已閱讀",
  acknowledged: (when) => `初始設定時的確認時間：${when}。`,
  order: "代理指示的順序",
  habitat: "Habitat的環境說明",
  personal: "使用者自己的指示",
  project: "工作區的AGENTS.md",
  preview: "使用者看到的內容",
  previewEmpty: "沒有文字時不會顯示。",
  editor: "規則文字",
  effect:
    "新使用者會在「代理指示」步驟前，或第一次開啟與其共用的內容前，確認已閱讀這段文字。已加入的使用者可以在「設定 › 帳號 › 代理指示」查看，不需要再次確認。",
  reach:
    "新開始或重新啟動的Habitat Pi對話會收到這段文字；使用Habitat隨附Pi啟動程式的終端機工作階段和Taskfleet工作代理也會收到。另外安裝的Pi版本和其他代理程式不會自動收到。",
  save: "儲存文字",
  saving: "正在儲存…",
  saved: "已儲存文字。",
  clearHint: "若要移除已發布的文字，請清空欄位並儲存。",
  active: "已發布",
  inactive: "未發布",
  loading: "正在讀取文字…",
  unavailable: "無法讀取網站的文字。",
  saveFailed: "無法確認是否已儲存。請先讀取已發布的文字，再重試。",
  saveConflict:
    "已發布的文字或其他網站規則有變動。請先讀取目前狀態，再重新儲存。",
  ackFailed: "無法確認你的閱讀確認是否已儲存。請再試一次。",
  ackConflict: "網站規則有變動。請先閱讀目前顯示的文字，再確認。",
  tooLong: "請將文字縮短到600位元組以內。",
  reload: "讀取已發布的文字",
  discardAndReload: "捨棄草稿並讀取已發布的文字",
});
