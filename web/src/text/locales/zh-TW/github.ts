import { locale } from "../../../i18n";
import { githubText } from "../../github";

export default locale("zh-TW", githubText, {
  expired: {
    title: "GitHub連線已過期或被撤銷",
    text: "GitHub不再接受伺服器的授權，伺服器也無法自行續期。請重新連線：GitHub會讓你返回此處，通常不會詢問任何內容。",
    short: "推送和gh無法使用。伺服器無法自行續期授權。",
    place:
      "GitHub不再接受伺服器上儲存的授權：它已過期或被撤銷。無法獲取程式碼儲存庫列表，也無法複製程式碼儲存庫。",
    fix: "重新連線",
  },
  disconnected: {
    title: "未連線GitHub",
    text: "伺服器上沒有你的GitHub登入資訊，因此推送、複製和gh無法使用。本地工作和對話可以正常進行。",
    short: "連線之前，推送和gh無法使用。",
    place: "伺服器上沒有你的GitHub登入資訊，因此無法獲取程式碼儲存庫列表。",
    fix: "連線GitHub",
  },
  unreachable: {
    title: "GitHub沒有回應",
    text: "你的授權仍已儲存。Habitat會再次檢查連線。你可以繼續在本地工作。",
    short: "Habitat會再次檢查連線。",
    place: "Habitat會再次檢查連線。未能載入程式碼儲存庫列表。",
  },
  oauthTitle: (owner) => `組織${owner}尚未核准伺服器的GitHub應用`,
  oauthText: (owner) =>
    `組織${owner}限制第三方應用的存取，因此推送、複製和gh無法用於該組織的程式碼儲存庫。請在GitHub設定（Authorized OAuth Apps）中申請核准：擁有者會收到申請通知，獲批後此警告會自動消失。`,
  oauthShort: (owner) => `需要組織${owner}的擁有者核准該應用。`,
  oauthPlace: (owner) =>
    `組織${owner}限制第三方應用的存取，因此伺服器看不到該組織的程式碼儲存庫。請在GitHub設定中申請核准；組織的擁有者會收到申請通知。`,
  oauthFix: "在GitHub上申請核准",
  samlTitle: (owner) => `組織${owner}要求單點登入`,
  samlText: (owner) =>
    `組織${owner}使用SAML單點登入，而伺服器的GitHub授權尚未獲準用於該組織，因此推送、複製和gh無法用於該組織的程式碼儲存庫。請在GitHub上完成該組織的單點登入，然後重新連線。`,
  samlShort: (owner) => `請完成組織${owner}的單點登入，然後重新連線。`,
  samlPlace: (owner) =>
    `組織${owner}要求SAML單點登入，但伺服器的GitHub授權尚未完成此步驟。請在GitHub上完成該組織的單點登入，然後重新連線。`,
  reconnect: "重新連線",
});
