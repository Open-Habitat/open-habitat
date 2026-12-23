import { locale } from "../../../i18n";
import { inlineSettingsText } from "../../inlineSettings";

export default locale("zh-TW", inlineSettingsText, {
  unconfirmed: "無法確認變更。",
  saving: "正在儲存…",
  saved: "已儲存",
  failed: (reason) => `未儲存：${reason}文字已保留；請按Enter鍵再試一次。`,
  invalid: (reason) => `未儲存：${reason}`,
  reauth: "請先使用GitHub登入以確認身分。之後會回到這個對話方塊。",
  stateUnknown: "無法確認本機授權的狀態。",
  disconnected: "已中斷與此伺服器的連線。授權仍保留在你的GitHub帳號中。",
  uncertain:
    "無法確定是否已中斷連線，也可能只完成了一部分。請重新檢查狀況，不要自動重複操作。",
  note: "Open Habitat的授權仍保留在你的GitHub帳號中。你可以在GitHub的設定中移除。",
  grantSettings: "GitHub設定",
  verify: "使用GitHub確認",
  verified: "你剛才已使用GitHub登入。現在可以中斷連線。",
  checking: "正在檢查…",
  retry: "重新檢查",
  check: "中斷連線…",
  question: "要中斷GitHub連線嗎？",
  effect:
    "伺服器會移除你的GitHub授權。之後代理無法推送，gh也無法使用。工作區和對話會保留，重新使用GitHub登入即可恢復連線。",
  cancel: "取消",
  confirm: "中斷連線",
});
