import { locale } from "../../../i18n";
import { googleGuideText } from "../../googleGuide";

const em = (text: string) => <em>{text}</em>;

export default locale("zh-TW", googleGuideText, {
  audienceTitle: "Google：哪些帳號可以連接",
  stepAudience: "哪些帳號",
  stepBrand: "名稱和隱私權",
  stepBrandOrg: "應用程式名稱",
  stepPublish: "發布",
  stepWorkspace: "工作帳號",
  stepReady: "試用",
  question: "哪些Google帳號可以連接到此伺服器？",
  org: {
    name: "只限組織帳號",
    body: "只限你組織的Google Workspace帳號。沒有Google警告，也沒有使用者人數上限。",
  },
  personal: {
    name: "也開放個人帳號",
    body: "任何Google帳號，包括Gmail。不需要Workspace，但需要公開的隱私權政策和你自己的網域。Google會顯示應用程式未經驗證的警告。每個專案從頭到尾最多只能有100位新使用者。工作帳號的管理員可以封鎖存取。",
  },
  smallGroup: "適合家人或小公司這類彼此認識的小群體，不適合公開服務。",
  notStored:
    "你的選擇只會影響這裡的步驟。Habitat不會儲存它，也不會變更Google的設定。",
  chooseFirst: "請先選擇哪些帳號可以連接。",
  existingNote: "憑證已經設定。Habitat看不到你在Google的選擇。",
  checkInGoogle: "到Google檢查目標對象",
  keepConnections: "這份指南不會變更憑證、連線或權限等級。",
  orgAlready: "如果Audience頁面顯示Internal，就不需要變更。",
  apisPersonal: "選擇一個只供此伺服器使用的Google Cloud專案，並啟用：",
  ownProject: "測試伺服器請使用另外的專案：使用者人數上限是依專案計算。",
  external:
    "External允許任何Google帳號。像這樣的小規模使用，Google不要求驗證，但會顯示警告。",
  supportEmail: "<管理用電子郵件地址>",
  supportNote: "你自己帳號的電子郵件地址，或你管理的群組地址。使用者會看到它。",
  homepage: "https://<你的網域>/",
  privacy: "https://<你的網域>/privacy",
  terms: "https://<你的網域>/terms",
  domain: "<你的網域>",
  domainNote:
    "網域必須是你的。Google會在Search Console檢查所有權。不能使用localhost。",
  privacyNote:
    "即使從未將應用程式送交Google驗證，也需要隱私權政策。請說明代理會讀取什麼、資料儲存在哪裡，以及會傳給誰，例如語言模型供應商。Habitat不會檢查這些內容，責任由你承擔。",
  termsNote: "是否必須提供服務條款，Google的說明前後不一。請提供。",
  previewTitle: "使用者在授予權限前看到的畫面",
  previewNote:
    "Google英文介面的路徑是Advanced › Go to … (unsafe)。其他語言的用字，以及「…」的位置會顯示哪個名稱，都尚未經過確認。品牌通過驗證之前，Google不會顯示應用程式的名稱或標誌。",
  restricted:
    "gmail.modify和drive屬於Google的受限制範圍，日曆和聯絡人屬於敏感範圍，所以此應用程式會有警告和人數上限。改用較小的範圍也無法免除。",
  makeExternal: (button) => (
    <>如果User type顯示Internal，請先選擇{em(button)}。</>
  ),
  publishWhere: "Publishing status顯示什麼？",
  testingWarn:
    "在Testing狀態下，只有加入Test users的人（最多100位）可以連接，而且連線會在7天後過期。",
  publishNow: (button) => <>選擇{em(button)}並確認。</>,
  productionOk: "已發布。這不是Google的驗證：使用者仍然會看到警告。",
  capTitle: "使用者人數上限",
  cap: "專案從頭到尾最多100位新使用者。移除連線或更換用戶端都不會重設這個上限。",
  capWhere: "在這裡查看已使用的人數。",
  noVerification: "這種用途不需要申請驗證（verification）。",
  publishInGoogle: "發布要在Google進行。在Habitat儲存憑證不會發布任何東西。",
  workspaceLead:
    "如果使用者的公司組織封鎖了應用程式，略過警告也沒有用。該組織的管理員可以將應用程式設為信任。請將以下內容傳給管理員：",
  workspaceMsgTitle: "給管理員的訊息",
  workspaceMsg: (id) =>
    `你好！貴組織有一位使用者想將工作帳號連接到我管理的Open Habitat伺服器，但組織封鎖了應用程式。如果你同意，可以依下列步驟將它設為信任：\n\nAdmin console › Security › Access and data control › API controls › Manage App Access › Configure new app\n用這個Client ID搜尋：${id}\n選擇組織或單位 › Trusted › Finish。\n\n變更最多可能需要24小時才會生效。`,
  workspaceRole: "需要在該組織的Admin console中具有Service Settings權限。",
  trustedNote:
    "Trusted只適用於該組織。這不是Google的驗證，對個人帳號也沒有任何影響。",
  trustedWarning:
    "該組織的使用者很可能不會再看到警告，但Google沒有明確這麼說。",
  workspaceLater: "只有在有人表示Google擋下連接時，才需要這個步驟。",
  savedNote: "憑證已儲存。這還不代表登入可以正常運作。",
  readyPersonal: [
    "在「設定 › 代理可用的資料 › Google」連接一個個人Gmail帳號。",
    "Google會顯示警告。繼續操作：Advanced › Go to … (unsafe)。",
    "「完整」和「唯讀」兩種等級都試試看。它們使用同一個用戶端。",
    "請代理讀取最新的一封郵件。",
  ],
  readyOrg: [
    "在「設定 › 代理可用的資料 › Google」連接一個組織帳號。",
    "請代理讀取最新的一封郵件。",
  ],
  migrationNote:
    "Google的說明並未保證，在Internal狀態下授權的連線於變更後仍然有效。它們很可能可以繼續使用，但請確認。",
  readyExisting: [
    "請代理用變更前就已連接的帳號讀取Gmail。",
    "連接一個新的個人Gmail帳號。Google會顯示警告，請透過Advanced繼續。",
    "如果舊的連線失效，由使用者自己在「代理可用的資料」重新連接。不要建立新的用戶端，也不要中斷所有連線。",
    "在Testing狀態下授權的連線仍然會過期：請在發布後重新連接。",
  ],
  unconfirmed: "未經確認",
  placeholder: "示意圖，不是Google的實際畫面。之後會換成實際截圖。",
  alt: {
    warning: "Google未驗證應用程式警告的示意圖",
    warningOpen: "展開Advanced後的Google警告示意圖",
    audience: "Google Auth platform的Audience頁面示意圖",
  },
  copied: "已複製",
  done: "完成",
  audienceMenu: "哪些帳號…",
});
