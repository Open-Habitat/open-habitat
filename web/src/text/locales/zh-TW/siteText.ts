import { locale } from "../../../i18n";
import { siteTextCopy } from "../../siteText";

export default locale("zh-TW", siteTextCopy, {
  title: "網站規則",
  limit: "此文本用於指導使用者和代理，不會檢測或阻止任何內容。",
  introduction:
    "這是管理員為此網站的所有人撰寫的文本。Habitat附帶的Pi代理的指令中也包含同一文本。",
  beforeOwn: "在你自己的指令之前",
  acknowledge: "我已閱讀",
  acknowledged: (when) => `初始設定中的確認時間：${when}。`,
  order: "代理指示的順序",
  habitat: "Habitat的環境指南",
  personal: "使用者自己的指令",
  project: "工作區的AGENTS.md",
  preview: "使用者看到的內容",
  previewEmpty: "空文本不會顯示。",
  editor: "規則文本",
  effect:
    "新使用者需在「代理指示」步驟之前確認已閱讀此文本。已加入的使用者可在「設定 › 帳號 › 代理指示」中檢視，無需再次確認。",
  reach:
    "新開始或重新啟動的Habitat Pi對話會包含此文本，使用Habitat附帶的Pi啟動器的終端機工作階段和Taskfleet工作代理也會包含。單獨安裝的Pi版本和其他代理程式不會自動獲得此文本。",
  save: "儲存文本",
  saving: "正在儲存…",
  saved: "文本已儲存。",
  clearHint: "如需移除已釋出的文本，請清空輸入框並儲存。",
  active: "已釋出",
  inactive: "未釋出",
  loading: "正在讀取文本…",
  unavailable: "無法讀取網站文本。",
  saveFailed: "無法確認是否已儲存。請先讀取已釋出的文本，再重試。",
  saveConflict:
    "已釋出的文本或其他網站規則已變更。請先讀取目前狀態，再重新儲存。",
  ackFailed: "無法確認你的閱讀確認是否已儲存。請重試。",
  ackConflict: "網站規則已變更。請先閱讀目前顯示的文本，再進行確認。",
  tooLong: "請將文本縮短至600位元組以內。",
  reload: "讀取已釋出的文本",
  discardAndReload: "放棄草稿並讀取已釋出的文本",
});
