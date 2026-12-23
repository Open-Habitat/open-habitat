import { locale } from "../../../i18n";
import { googleConnectText } from "../../googleConnect";

export default locale("zh-TW", googleConnectText, {
  note: "Google可能會警告，此伺服器的應用程式尚未經過驗證。",
  noteCheck: (host) => `只有在你認得伺服器${host}時才繼續。`,
  blocked:
    "如果Google顯示「Access blocked」（已封鎖存取權），請聯絡此伺服器的管理員，要求允許個人帳號。",
  more: "如果Google發出警告或擋下我，該怎麼辦？",
  less: "隱藏說明",
  waitLink: "Google發出警告或擋下你了嗎？",
  stoppedGroup: "Google擋下了你",
  who: {
    self: "你可以自行繼續",
    server: "聯絡此伺服器的管理員",
    org: "聯絡工作或學校帳號的管理員",
    wait: "等一段時間再試",
  },
  help: {
    warning: "Google警告應用程式尚未經過驗證",
    unfamiliar: "名稱或頁面看起來很陌生",
    org: "你的組織不允許此應用程式",
    internal: "此應用程式只供所屬組織的帳號使用",
    testing: "此應用程式只供測試人員使用",
    cap: "此應用程式不再接受更多使用者",
    rate: "新的登入次數過多",
  },
  warningBody:
    "伺服器管理員在Google註冊了自己的應用程式，而Google尚未審查它。出現警告並不代表有任何故障。",
  warningCheck: "只有在分頁的網址以下列內容開頭時才繼續：",
  pathLead: "英文版Google頁面的路徑：",
  pathNote:
    "「…」的位置是應用程式的名稱或識別碼。其他語言的Google頁面用字可能不同，尚未經過確認。",
  noWarning: "如果沒有出現警告，也不代表少了什麼。",
  unfamiliarBody:
    "不要繼續。請關閉Google的分頁、取消此對話方塊，並詢問伺服器管理員，應用程式在Google上顯示的名稱是什麼。",
  noShare: "沒有人需要你的Google密碼或返回網址。不要交給任何人，包括代理。",
  orgBody:
    "你的工作或學校帳號管理員，可以在Google管理控制台中用這個識別碼將應用程式設為信任。核准後最多可能要一天才會生效。這不會影響個人Gmail帳號。",
  clientId: "應用程式識別碼（client ID）",
  internalBody:
    "此應用程式目前只接受管理員所屬組織的帳號。請使用組織帳號登入，或要求管理員一併允許個人帳號。",
  testingBody:
    "此應用程式仍在測試階段。請要求伺服器管理員將你的帳號加入測試人員，或發布應用程式。",
  capBody:
    "Google會限制能連接未驗證應用程式的新使用者人數，而且這個上限不會重設。請通知伺服器管理員。",
  rateBody:
    "Google會限制新使用者加入的速度。請稍後再試。如果再次發生，請通知伺服器管理員。",
  code: "Google的錯誤代碼：",
  retryNoHelp: "再試一次也沒有用。",
  stoppedAtGoogle:
    "你在Google的頁面上中止了登入，沒有連接任何帳號。你可以重新開啟Google繼續，或是取消。",
  googleError: (code) =>
    `Google因為錯誤${code}結束了登入，沒有連接任何帳號。你可以重新開啟Google，或是取消。`,
  grantLead: "代理現在可以使用",
  grantNo: "未授予",
  grantPartial: "之後重新登入，就可以授予缺少的權限。",
  placeholder: "示意圖，不是Google的實際畫面。",
  alt: {
    warning: "Google警告的示意圖：Advanced連結",
    warningOpen: "Google警告的示意圖：Go to … (unsafe)連結",
  },
});
