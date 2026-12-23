import { locale } from "../../../i18n";
import { googleGuideText } from "../../googleGuide";

const em = (text: string) => <em>{text}</em>;

export default locale("zh-TW", googleGuideText, {
  audienceTitle: "Google：哪些帳號可以連線",
  stepAudience: "允許的帳號",
  stepBrand: "名稱和隱私",
  stepBrandOrg: "應用名稱",
  stepPublish: "釋出",
  stepWorkspace: "工作帳號",
  stepReady: "試用",
  question: "哪些Google帳號可以連線到此伺服器？",
  org: {
    name: "僅限組織帳號",
    body: "僅限你所在組織的Google Workspace帳號。沒有Google警告，也沒有使用者數量上限。",
  },
  personal: {
    name: "也允許個人帳號",
    body: "任何Google帳號，包括Gmail帳號。不需要Workspace，但需要公開的隱私政策和你自己的域名。Google會顯示應用未經驗證的警告。每個專案在整個存續期間最多允許100個新使用者。工作帳號的管理員可以阻止存取。",
  },
  smallGroup: "適合家庭或小公司等人數不多、彼此認識的群體，不適合公共服務。",
  notStored:
    "你的選擇僅用於調整這些步驟。Habitat不會儲存它，也不會變更Google的設定。",
  chooseFirst: "請先選擇哪些帳號可以連線。",
  existingNote: "憑證已設定。Habitat無法看到在Google中的選擇。",
  checkInGoogle: "在Google中檢查受眾設定",
  keepConnections: "本指南不會變更憑證、連線或存取權限級別。",
  orgAlready: "如果Audience頁面顯示Internal，則無需變更任何內容。",
  apisPersonal: "選擇一個僅用於此伺服器的Google Cloud專案，並啟用：",
  ownProject: "測試伺服器請使用單獨的專案：使用者數量上限按專案計算。",
  external:
    "External允許任何Google帳號。對於這類小規模使用，Google不要求驗證，但會顯示警告。",
  supportEmail: "<管理聯絡電子郵件>",
  supportNote: "你自己帳號的電子郵件地址，或你管理的群組地址。使用者會看到它。",
  homepage: "https://<你的域名>/",
  privacy: "https://<你的域名>/privacy",
  terms: "https://<你的域名>/terms",
  domain: "<你的域名>",
  domainNote:
    "域名必須歸你所有。Google會在Search Console中檢查所有權。不能使用localhost。",
  privacyNote:
    "即使從不將應用提交給Google驗證，也需要隱私政策。請說明代理會讀取什麼、資料儲存在哪裡，以及會傳給誰，例如語言模型供應商。Habitat不會檢查這些內容；這由你負責。",
  termsNote: "對於是否必須提供服務條款，Google的指南說法不一。建議提供。",
  previewTitle: "使用者在授權之前看到的內容",
  previewNote:
    "Google英文介面中的路徑是Advanced › Go to … (unsafe)。其他語言中的措辭，以及「…」處顯示哪個名稱，均未經確認。品牌通過驗證之前，Google不會顯示應用名稱或徽標。",
  restricted:
    "gmail.modify和drive屬於Google的受限權限範圍，日曆和通訊錄屬於敏感權限範圍。因此，警告和使用者數量上限適用於此應用。改用更小的權限範圍也無法消除這些限制。",
  makeExternal: (button) => (
    <>如果User type顯示Internal，請先選擇{em(button)}。</>
  ),
  publishWhere: "Publishing status顯示什麼？",
  testingWarn:
    "在Testing狀態下，只有新增到Test users的使用者（最多100人）可以連線，且連線會在7天后過期。",
  publishNow: (button) => <>選擇{em(button)}並確認。</>,
  productionOk: "已釋出。這不代表已通過Google驗證：使用者仍會看到警告。",
  capTitle: "使用者數量上限",
  cap: "專案整個存續期間最多100個新使用者。移除連線或更換客戶端不會重置此上限。",
  capWhere: "在此檢視已使用的數量。",
  noVerification: "這種用途無需申請驗證（verification）。",
  publishInGoogle: "釋出在Google中進行。在Habitat中儲存憑證不會發布任何內容。",
  workspaceLead:
    "如果使用者的工作組織阻止了此應用，跳過警告也無濟於事。該組織的管理員可以信任此應用。請向其傳送：",
  workspaceMsgTitle: "給管理員的訊息",
  workspaceMsg: (id) =>
    `你好！你所在組織的一位使用者想將其工作帳號連線到我執行的Open Habitat伺服器，但組織阻止了該應用。如果你同意，可以按以下步驟信任它：\n\nAdmin console › Security › Access and data control › API controls › Manage App Access › Configure new app\n使用此Client ID搜尋：${id}\n選擇組織或部門 › Trusted › Finish。\n\n變更最多可能需要24小時才能生效。`,
  workspaceRole: "需要在該組織的Admin console中具有Service Settings管理權限。",
  trustedNote:
    "Trusted僅適用於該組織。它不代表已通過Google驗證，也不會改變個人帳號的任何情況。",
  trustedWarning:
    "該組織的使用者很可能不會再看到警告，但Google沒有對此作出明確說明。",
  workspaceLater: "只有在有人反映Google阻止連線時，才需要執行此步驟。",
  savedNote: "憑證已儲存。但這還不能說明登入可以正常使用。",
  readyPersonal: [
    "在「設定 › 代理可用資料 › Google」中連線一個個人Gmail帳號。",
    "Google會顯示警告。請繼續：Advanced › Go to … (unsafe)。",
    "分別試用「完全」和「唯讀」兩種級別。它們使用同一個客戶端。",
    "讓代理讀取最新的一封郵件。",
  ],
  readyOrg: [
    "在「設定 › 代理可用資料 › Google」中連線一個組織帳號。",
    "讓代理讀取最新的一封郵件。",
  ],
  migrationNote:
    "Google的指南沒有承諾，在Internal狀態下授權的連線會在變更後繼續有效。它們很可能仍可使用，但請進行檢查。",
  readyExisting: [
    "讓代理用變更之前已連線的帳號讀取Gmail。",
    "連線一個新的個人Gmail帳號。Google會顯示警告；請通過Advanced繼續。",
    "如果舊連線失效，由使用者在「代理可用資料」中重新連線。不要建立新客戶端，也不要斷開所有連線。",
    "在Testing狀態下授權的連線仍會過期：請在釋出後重新連線。",
  ],
  unconfirmed: "未經確認",
  placeholder: "示意圖，並非Google的真實介面。真實截圖將在以後提供。",
  alt: {
    warning: "Google未驗證應用警告示意圖",
    warningOpen: "展開Advanced後的Google警告示意圖",
    audience: "Google Auth platform的Audience頁面示意圖",
  },
  copied: "已複製",
  done: "完成",
  audienceMenu: "允許哪些帳號…",
});
