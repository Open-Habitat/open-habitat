import { locale } from "../../../i18n";
import { inlineSettingsText } from "../../inlineSettings";

export default locale("zh-TW", inlineSettingsText, {
  unconfirmed: "無法確認變更。",
  saving: "正在儲存…",
  saved: "已儲存",
  failed: (reason) => `未儲存：${reason}文本已保留；請按Enter重試。`,
  invalid: (reason) => `未儲存：${reason}`,
  reauth: "請先使用GitHub登入進行確認。之後你會回到此對話方塊。",
  stateUnknown: "無法確認本地授權的狀態。",
  disconnected: "已與此伺服器斷開連線。授權仍保留在你的GitHub帳號中。",
  uncertain:
    "斷開連線的結果不確定或僅部分完成。請重新檢查情況，不要自動重複操作。",
  note: "Open Habitat的授權仍保留在你的GitHub帳號中。你可以在GitHub的設定中移除。",
  grantSettings: "GitHub設定",
  verify: "使用GitHub確認",
  verified: "你剛剛使用GitHub登入。現在可以斷開連線。",
  checking: "正在檢查…",
  retry: "重新檢查",
  check: "斷開連線…",
  question: "斷開GitHub連線？",
  effect:
    "伺服器會移除你的GitHub授權。之後代理無法推送，gh也無法使用。工作區和對話會保留，使用GitHub登入即可恢復連線。",
  cancel: "取消",
  confirm: "斷開連線",
});
