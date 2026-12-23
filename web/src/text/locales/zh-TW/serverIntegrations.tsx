import { locale } from "../../../i18n";
import { serverIntegrationsText } from "../../serverIntegrations";

const em = (text: string) => <em>{text}</em>;

export default locale("zh-TW", serverIntegrationsText, {
  dropboxLimit: "開發模式：連線人數達到50人後，請在兩週內申請轉為生產模式。",
  offered: "已提供",
  notOffered: "未提供",
  toolMissing: (tools) =>
    tools ? `未提供 · 缺少${tools}` : "未提供 · 缺少工具",
  waiting: "正在等待伺服器",
  uncertain: "狀態不確定",
  unknown: "狀態未知",
  invalidAudience: (tenant) =>
    `可登入的受眾設為${tenant}，但應用現在只面向單個組織。請填寫該組織的Directory (tenant) ID。`,
  invalidTenant: "Directory (tenant) ID缺失或格式不正確。",
  invalidClient: "client id缺失或格式不正確。",
  invalidValues: "寫入伺服器的值格式不正確。",
  setOnServer: "在伺服器上設定",
  setOnServerOn: (day) => `${day}在伺服器上設定`,
  githubId: (id) => `GitHub ID ${id}`,
  copy: (label) => `複製${label}`,
  openPage: "開啟頁面",
  apis: "API",
  chooseProject: "選擇組織的Google Cloud專案，並啟用：",
  enableInGoogle: "在Google Cloud中啟用",
  audience: "受眾",
  internal:
    "選擇Internal需要Google Workspace。只有該組織的帳號可以連線，無需經過Google驗證。",
  scopes: "權限",
  scopesLabel: "權限",
  client: "客戶端和憑證",
  inGoogle: "在Google Cloud中",
  selected: "已選擇",
  agentClient:
    "只有代理使用此客戶端。此選項不會授予額外權限，但Google的部分MCP服務只接受標記為代理的客戶端。",
  noRedirect: (address) => <>沒有重定向地址。伺服器使用地址{address}。</>,
  chooseFinally: (button) => <>最後選擇{em(button)}。</>,
  googleShows: (window) => <>Google會顯示{em(window)}視窗：</>,
  chooseAppTab: (tab) => <>選擇應用，然後選擇{em(tab)}分頁。</>,
  create: "建立應用",
  openDropbox: "開啟Dropbox App Console",
  appFolder:
    "在此級別，使用者只同步應用自己的資料夾（Apps/<應用名稱>）。代理看不到Dropbox中的其他內容。",
  fullDropbox: "使用者會同步整個Dropbox，因此僅選擇App folder是不夠的。",
  dropboxNameFolder: "Open Habitat <組織> 應用資料夾",
  dropboxName: "Open Habitat <組織>",
  uniqueName: (button) => (
    <>名稱必須唯一，且不能包含「Dropbox」一詞。選擇{em(button)}。</>
  ),
  dropboxOwner: "應用歸建立它的帳號所有。請使用組織共用的Dropbox帳號。",
  dropboxScopes: (button) => (
    <>
      account_info.read已經選好。可用瀏覽器的查詢功能（Ctrl+F或⌘F）找到其他權限。最後選擇
      {em(button)}。
    </>
  ),
  laterChange: "以後的變更不適用於已連線的帳號。",
  settingsStep: "設定和憑證",
  inDropbox: "在Dropbox App Console中",
  exactAddress: (button) => (
    <>選擇{em(button)}。地址必須與此完全一致，包括斜槓。</>
  ),
  additionalUsers:
    "新應用處於開發模式（Development），如果不進行此操作，只有應用的擁有者可以連線。",
  sameSettings: "在同一Settings頁面的上方：",
  chooseClient: (client) => <>選擇客戶端{em(client)}。</>,
  newSecret: "Google不會再次顯示舊金鑰。請為客戶端新增新金鑰，並從視窗中複製。",
  levelOf: (provider, level) => `${provider}，級別：${level}`,
  sharedLevelOf: (provider, level) => `${provider}，級別：${level}，多組織應用`,
  haveClient: "我已有客戶端",
  haveApp: "我已有應用",
  newSecretTitle: "新金鑰",
  credentials: "憑證",
  replaceEffect:
    "在你從Google中刪除舊金鑰之前，已連線的帳號會繼續使用它。刪除後，這些帳號必須重新登入。",
  secretOnce: "Google只在此視窗中顯示金鑰。請先貼上金鑰，再關閉視窗。",
  setupTitle: (section, replace) =>
    `${section}：${replace ? "更換憑證" : "設定憑證"}`,
  stepOf: (n, total) => `第${n}步，共${total}步`,
  here: "填寫到這裡",
  back: "返回",
  cancel: "取消",
  savingWait: "正在等待伺服器…",
  save: "儲存",
  next: "下一步",
  removeLevelTitle: (section) => `要移除此級別的憑證（${section}）嗎？`,
  levelGone: "連線時將無法再選擇此級別。",
  levelRelogin: "以此級別連線的帳號將無法重新登入。",
  sharedGone: "適用於列表中所有沒有為此級別設定自有應用的組織。",
  removeCredentials: "移除憑證",
  removeTitle: (provider) => `要移除${provider}的憑證嗎？`,
  noNew: "將無法連線新帳號。",
  noRelogin: "已連線的帳號將無法重新登入。",
  syncStops: "已連線帳號的同步會停止。",
  stepHidden: "初始設定中的這一步會隱藏。",
  otherLater: "移除後可以設定另一個應用。",
  fixTitle: (provider, tools) => `${provider}：缺少${tools || "工具"}`,
  runOnServer: "在伺服器上執行：",
  command: "指令",
  close: "關閉",
  service: "服務",
  state: "狀態",
  connectNote: "每個人在「設定 › 代理可用資料」中自行連線已提供的服務。",
  setupOff: "伺服器設定已關閉通過瀏覽器設定憑證的功能。",
  onboardingStep: (provider, hidden) =>
    hidden
      ? `尚不可用：在服務就緒之前，使用者的初始設定中會隱藏${provider}這一步。開啟初始設定。`
      : `可用：使用者在「設定 › 代理可用資料」中自行連線${provider}，它也會作為一個步驟顯示在使用者的初始設定中。開啟初始設定。`,
  inOnboardingHidden: "不可用 · 步驟已隱藏",
  inOnboarding: "可用",
  invalid: "憑證無效：",
  refresh: "重新整理",
  fix: "修復…",
  setCredentials: "設定憑證…",
  credentialsOf: (name) => `${name}：憑證`,
  credentialsMenu: "憑證",
  enableApis: "在Google Cloud中啟用API",
  replaceCredentials: "更換憑證…",
  setupDisabled: "已關閉通過瀏覽器設定的功能",
  removeCredentialsMenu: "移除憑證…",
  level: (level) => `級別：${level}`,
  notInUse: "未使用",
  errors: {
    googleId: "請檢查Client ID：它應以.apps.googleusercontent.com結尾。",
    googleSecret: "請檢查Client secret。",
    dropboxKey: "請檢查App key。",
    dropboxSecret: "請檢查App secret。",
    microsoftClient: "請檢查Application (client) ID：格式為8-4-4-4-12。",
    microsoftTenant: "請檢查Directory (tenant) ID：格式為8-4-4-4-12。",
    sameGoogle: "此內容與Client ID相同。",
    sameMicrosoft: "此內容與client id相同。",
    sameDropbox: "此內容與App key相同。",
  },
  refusals: {
    browser_setup_disabled: "伺服器設定已關閉通過瀏覽器設定憑證的功能。",
    host_busy: "伺服器正在維護。沒有變更任何內容；請稍後重試。",
    integrations_file_invalid:
      "伺服器的整合配置檔案需要通過指令列維護。沒有變更任何內容。",
    login: "登入工作階段已結束。請重新登入。",
    admin_required: "只有管理員可以設定憑證。",
    invalid_request: "伺服器不接受這些憑證。請檢查各個欄位。",
    integration_tenants_full:
      "列表中已有32個組織，無法再新增。沒有變更任何內容。",
  },
  refused: "伺服器沒有進行變更。",
  sessionEnded: "登入工作階段已結束。請重新登入。",
  loadFailed: "無法載入整合設定。",
  reload: "重新載入",
  loading: "正在載入整合…",
  refreshFailed: "未能重新整理資訊。",
  catalogFailed: "無法讀取服務的狀態。",
});
