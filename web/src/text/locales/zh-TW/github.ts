import { locale } from "../../../i18n";
import { githubText } from "../../github";

export default locale("zh-TW", githubText, {
  expired: {
    title: "GitHub連線已過期或遭撤銷",
    text: "GitHub不再接受伺服器的授權，伺服器也無法自行更新授權。請重新連線：GitHub會將你帶回這裡，通常不會再詢問任何事項。",
    short: "無法使用推送和gh。伺服器無法自行更新授權。",
    place:
      "GitHub不再接受儲存在伺服器上的授權：授權已過期或遭撤銷。無法取得儲存庫清單，也無法複製儲存庫。",
    fix: "重新連線",
  },
  disconnected: {
    title: "尚未連接GitHub",
    text: "伺服器上沒有你的GitHub登入資訊，因此無法使用推送、複製和gh。本機工作和對話仍可正常使用。",
    short: "連接之前，無法使用推送和gh。",
    place: "伺服器上沒有你的GitHub登入資訊，因此無法取得儲存庫清單。",
    fix: "連接GitHub",
  },
  unreachable: {
    title: "GitHub沒有回應",
    text: "你的授權仍然保留。Habitat會再次檢查連線。你可以繼續在本機工作。",
    short: "Habitat會再次檢查連線。",
    place: "Habitat會再次檢查連線。未能載入儲存庫清單。",
  },
  oauthTitle: (owner) => `組織${owner}尚未核准伺服器的GitHub應用程式`,
  oauthText: (owner) =>
    `組織${owner}限制第三方應用程式的存取權，因此無法在該組織的儲存庫使用推送、複製和gh。請在GitHub的設定（Authorized OAuth Apps）中申請核准：擁有者會收到申請通知，核准後這則警告會自動消失。`,
  oauthShort: (owner) => `需要由組織${owner}的擁有者核准這個應用程式。`,
  oauthPlace: (owner) =>
    `組織${owner}限制第三方應用程式的存取權，因此伺服器看不到該組織的儲存庫。請在GitHub的設定中申請核准；組織的擁有者會收到申請通知。`,
  oauthFix: "在GitHub申請核准",
  samlTitle: (owner) => `組織${owner}要求單一登入`,
  samlText: (owner) =>
    `組織${owner}使用SAML單一登入，但伺服器的GitHub授權尚未通過該組織的核准，因此無法在其儲存庫使用推送、複製和gh。請在GitHub完成該組織的單一登入，然後重新連線。`,
  samlShort: (owner) => `請完成組織${owner}的單一登入，然後重新連線。`,
  samlPlace: (owner) =>
    `組織${owner}要求SAML單一登入，但伺服器的GitHub授權尚未完成這個步驟。請在GitHub完成該組織的單一登入，然後重新連線。`,
  reconnect: "重新連線",
});
