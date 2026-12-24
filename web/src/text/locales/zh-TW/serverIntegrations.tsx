import { locale } from "../../../i18n";
import { serverIntegrationsText } from "../../serverIntegrations";

const em = (text: string) => <em>{text}</em>;

export default locale("zh-TW", serverIntegrationsText, {
  dropboxLimit:
    "開發模式：連接人數達到50人後，請在兩週內申請正式使用（production）。",
  offered: "已提供",
  notOffered: "未提供",
  ruled: "未提供 · 本站規則",
  openRule: "開啟規則",
  toolMissing: (tools) =>
    tools ? `未提供 · 缺少${tools}` : "未提供 · 缺少工具",
  waiting: "正在等待伺服器",
  uncertain: "狀態不確定",
  unknown: "狀態不明",
  invalidAudience: (tenant) =>
    `可登入的對象設為${tenant}，但應用程式現在只供單一組織使用。請提供該組織的Directory (tenant) ID。`,
  invalidTenant: "缺少Directory (tenant) ID，或格式不正確。",
  invalidClient: "缺少client id，或格式不正確。",
  invalidValues: "寫在伺服器上的值格式不正確。",
  setOnServer: "已在伺服器上設定",
  setOnServerOn: (day) => `已於${day}在伺服器上設定`,
  githubId: (id) => `GitHub ID ${id}`,
  copy: (label) => `複製${label}`,
  openPage: "開啟頁面",
  apis: "API",
  chooseProject: "選擇組織的Google Cloud專案，並啟用：",
  enableInGoogle: "在Google Cloud中啟用",
  audience: "目標對象",
  internal:
    "Internal需要Google Workspace。只有該組織的帳號可以連接，不必經過Google驗證。",
  scopes: "權限",
  scopesLabel: "權限",
  client: "用戶端和憑證",
  inGoogle: "在Google Cloud中",
  selected: "已選擇",
  agentClient:
    "只有代理會使用這個用戶端。這個選項不會授予額外權限，但Google的部分MCP服務只接受標示為代理的用戶端。",
  noRedirect: (address) => <>沒有重新導向位址。伺服器使用位址{address}。</>,
  chooseFinally: (button) => <>最後選擇{em(button)}。</>,
  googleShows: (window) => <>Google會顯示{em(window)}視窗：</>,
  chooseAppTab: (tab) => <>選擇應用程式，然後選擇{em(tab)}分頁。</>,
  create: "建立應用程式",
  openDropbox: "開啟Dropbox App Console",
  appFolder:
    "在這個等級，使用者只會同步應用程式自己的資料夾（Apps/<應用程式名稱>）。代理看不到Dropbox的其他內容。",
  fullDropbox: "使用者會同步整個Dropbox，因此App folder不夠用。",
  dropboxNameFolder: "Open Habitat <組織> 應用程式資料夾",
  dropboxName: "Open Habitat <組織>",
  uniqueName: (button) => (
    <>名稱必須是唯一的，而且不能包含Dropbox這個字。選擇{em(button)}。</>
  ),
  dropboxOwner: "應用程式屬於建立它的帳號。請使用組織共用的Dropbox帳號。",
  dropboxScopes: (button) => (
    <>
      account_info.read已經選好。其他權限可以用瀏覽器的搜尋功能（Ctrl+F或⌘F）尋找。最後選擇
      {em(button)}。
    </>
  ),
  laterChange: "之後的變更不適用於已連接的帳號。",
  settingsStep: "設定和憑證",
  inDropbox: "在Dropbox App Console中",
  exactAddress: (button) => (
    <>選擇{em(button)}。位址必須與此完全相同，包括斜線。</>
  ),
  additionalUsers:
    "新的應用程式處於開發模式（Development），不這麼做的話，只有應用程式的擁有者可以連接。",
  sameSettings: "在同一個Settings頁面的上方：",
  chooseClient: (client) => <>選擇用戶端{em(client)}。</>,
  newSecret: "Google不會再次顯示舊的密鑰。請為用戶端新增密鑰，並從視窗中複製。",
  levelOf: (provider, level) => `${provider}，等級：${level}`,
  sharedLevelOf: (provider, level) =>
    `${provider}，等級：${level}，多組織應用程式`,
  haveClient: "我已經有用戶端",
  haveApp: "我已經有應用程式",
  newSecretTitle: "新密鑰",
  credentials: "憑證",
  replaceEffect:
    "已連接的帳號會繼續使用舊的密鑰，直到你在Google刪除它為止。之後這些帳號必須重新登入。",
  secretOnce: "Google只會在這個視窗顯示密鑰。請先貼上，再關閉視窗。",
  setupTitle: (section, replace) =>
    `${section}：${replace ? "更換憑證" : "設定憑證"}`,
  stepOf: (n, total) => `步驟${n}/${total}`,
  here: "填在這裡",
  back: "返回",
  cancel: "取消",
  savingWait: "正在等待伺服器…",
  save: "儲存",
  next: "下一步",
  removeLevelTitle: (section) => `要移除這個等級的憑證（${section}）嗎？`,
  levelGone: "連接時將無法再選擇這個等級。",
  levelRelogin: "以這個等級連接的帳號將無法重新登入。",
  sharedGone: "清單中沒有為這個等級設定專屬應用程式的組織，都會受到影響。",
  removeCredentials: "移除憑證",
  removeTitle: (provider) => `要移除${provider}的憑證嗎？`,
  noNew: "將無法連接新的帳號。",
  noRelogin: "已連接的帳號將無法重新登入。",
  syncStops: "已連接帳號的同步會停止。",
  stepHidden: "初始設定中的這個步驟會隱藏。",
  otherLater: "移除後可以設定另一個應用程式。",
  fixTitle: (provider, tools) => `${provider}：缺少${tools || "工具"}`,
  runOnServer: "在伺服器上執行：",
  command: "指令",
  close: "關閉",
  service: "服務",
  state: "狀態",
  connectNote: "已提供的服務由每個人自行在「設定 › 代理可用的資料」連接。",
  setupOff: "伺服器設定已關閉從瀏覽器設定憑證的功能。",
  onboardingStep: (provider, hidden) =>
    hidden
      ? `尚未提供：在服務就緒之前，使用者的初始設定會隱藏${provider}步驟。開啟初始設定。`
      : `已提供：使用者自行在「設定 › 代理可用的資料」連接${provider}，初始設定中也會顯示這個步驟。開啟初始設定。`,
  inOnboardingHidden: "未提供 · 步驟已隱藏",
  inOnboarding: "已提供",
  invalid: "憑證無效：",
  refresh: "重新整理",
  fix: "修正…",
  setCredentials: "設定憑證…",
  credentialsOf: (name) => `${name}：憑證`,
  credentialsMenu: "憑證",
  enableApis: "在Google Cloud中啟用API",
  replaceCredentials: "更換憑證…",
  setupDisabled: "已關閉從瀏覽器設定的功能",
  removeCredentialsMenu: "移除憑證…",
  level: (level) => `等級：${level}`,
  notInUse: "未使用",
  errors: {
    googleId: "請檢查Client ID：它應以.apps.googleusercontent.com結尾。",
    googleSecret: "請檢查Client secret。",
    dropboxKey: "請檢查App key。",
    dropboxSecret: "請檢查App secret。",
    microsoftClient: "請檢查Application (client) ID：格式為8-4-4-4-12。",
    microsoftTenant: "請檢查Directory (tenant) ID：格式為8-4-4-4-12。",
    sameGoogle: "這與Client ID相同。",
    sameMicrosoft: "這與client id相同。",
    sameDropbox: "這與App key相同。",
  },
  refusals: {
    browser_setup_disabled: "伺服器設定已關閉從瀏覽器設定憑證的功能。",
    host_busy: "伺服器正在維護。沒有任何變更；請稍後再試。",
    integrations_file_invalid:
      "伺服器的整合設定檔需要從命令列維護。沒有任何變更。",
    login: "登入工作階段已結束。請重新登入。",
    admin_required: "只有管理員可以設定憑證。",
    invalid_request: "伺服器不接受這組憑證。請檢查各個欄位。",
    integration_tenants_full: "清單中已有32個組織，無法再新增。沒有任何變更。",
  },
  refused: "伺服器沒有做任何變更。",
  sessionEnded: "登入工作階段已結束。請重新登入。",
  loadFailed: "無法載入整合的設定。",
  reload: "重新載入",
  loading: "正在載入整合…",
  refreshFailed: "無法重新整理資訊。",
  catalogFailed: "無法讀取服務的狀態。",
});
