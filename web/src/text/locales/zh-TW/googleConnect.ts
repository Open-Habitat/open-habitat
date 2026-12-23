import { locale } from "../../../i18n";
import { googleConnectText } from "../../googleConnect";

export default locale("zh-TW", googleConnectText, {
  note: "Google可能會警告，它尚未驗證此伺服器的應用。",
  noteCheck: (host) => `僅當你認識伺服器${host}時才繼續。`,
  blocked:
    "如果Google顯示「Access blocked」（存取被阻止），請讓此伺服器的管理員允許個人帳號。",
  more: "如果Google發出警告或阻止我怎麼辦？",
  less: "隱藏幫助",
  waitLink: "Google發出了警告或阻止了你？",
  stoppedGroup: "Google阻止了你",
  who: {
    self: "你可以自行繼續",
    server: "聯絡此伺服器的管理員",
    org: "聯絡工作或學校帳號的管理員",
    wait: "等待一段時間後重試",
  },
  help: {
    warning: "Google警告尚未驗證此應用",
    unfamiliar: "名稱或頁面看起來不熟悉",
    org: "你的組織不允許使用此應用",
    internal: "此應用僅供其所屬組織的帳號使用",
    testing: "此應用僅供測試人員使用",
    cap: "此應用不再接受更多使用者",
    rate: "新登入次數過多",
  },
  warningBody:
    "伺服器管理員在Google註冊了自己的應用，但Google尚未稽核。出現警告並不代表有任何故障。",
  warningCheck: "僅當分頁的地址以下列內容開頭時才繼續：",
  pathLead: "在英文版Google頁面中：",
  pathNote:
    "「…」處為應用的名稱或識別符號。其他語言的Google頁面可能使用不同的文字，具體措辭未經確認。",
  noWarning: "如果沒有出現警告，也不代表缺少什麼。",
  unfamiliarBody:
    "不要繼續。請關閉Google分頁，取消此對話方塊，並詢問伺服器管理員該應用在Google中顯示的名稱。",
  noShare:
    "任何人都不需要你的Google密碼或返回地址。不要將它們提供給任何人，包括代理。",
  orgBody:
    "工作或學校帳號的管理員可以在Google管理控制台中使用此識別符號信任該應用。核准可能需要一天才能生效。這不會影響個人Gmail帳號。",
  clientId: "應用識別符號（client ID）",
  internalBody:
    "此應用目前只接受管理員所在組織的帳號。請使用組織帳號登入，或讓管理員同時允許個人帳號。",
  testingBody:
    "此應用仍處於測試階段。請讓伺服器管理員將你的帳號新增為測試人員，或釋出該應用。",
  capBody:
    "Google限制了可以連線到未驗證應用的新使用者總數，且此配額不會重置。請告知伺服器管理員。",
  rateBody:
    "Google限制了新使用者加入的速度。請稍後重試。如果再次發生，請告知伺服器管理員。",
  code: "Google錯誤程式碼：",
  retryNoHelp: "重試無法解決問題。",
  stoppedAtGoogle:
    "你在Google頁面上中止了登入，未連線任何帳號。你可以重新開啟Google繼續，或取消。",
  googleError: (code) =>
    `Google因錯誤${code}終止了登入，未連線任何帳號。你可以重新開啟Google，或取消。`,
  grantLead: "代理現在可以使用",
  grantNo: "未授予",
  grantPartial: "你可以稍後重新登入，授予缺少的權限。",
  placeholder: "示意圖，並非Google的真實介面。",
  alt: {
    warning: "Google警告示意圖：Advanced連結",
    warningOpen: "Google警告示意圖：Go to … (unsafe)連結",
  },
});
