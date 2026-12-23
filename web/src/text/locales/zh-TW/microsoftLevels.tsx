import { formatNumber, locale } from "../../../i18n";
import { microsoftLevelsText } from "../../microsoftLevels";

const count = (n: number) => formatNumber(n);

// Entra's own labels stay in English: the administrator finds them on
// Entra's pages.
export default locale("zh-TW", microsoftLevelsText, {
  title: "Microsoft 365：各級別的應用",
  result: {
    own: "自己的組織",
    shared: "多個組織",
    both: "自己的組織 + 多個組織",
    level: (name, kind) => `${name}（${kind}）`,
    rowSaved: "已儲存：",
    listed: (n) => `列表中有${count(n)}個組織`,
    approval: (names) =>
      `需要管理員核准：${names}。Habitat無法得知是否已經核准。`,
    approvalMany: (n) =>
      `需要${count(n)}個組織的管理員核准。Habitat無法得知是否已經核准。`,
    untested: "Habitat尚未嘗試登入。",
    ownMissing: "組織列表中缺少你自己的組織。",
    resume: (level, step) =>
      `正在進行，未儲存：${level}，${step}。選擇「級別」可從同一處繼續。`,
    cost: "試用時，「唯讀」就足夠了。每個級別都是單獨的應用，其他組織的管理員需要分別核准。你可以稍後新增級別。",
    picked: (n, kind) => `已選擇，未儲存：${count(n)}個級別，${kind}。`,
    costNow: (n, a) => `列表中有${count(n)}個其他組織：需要${count(a)}次核准。`,
    heading: (h) => <>當Entra的標題為{h}時，說明你位於正確的頁面。</>,
    entraOnly: "Habitat在此步驟不會儲存任何內容。請在Entra中進行變更。",
    clientLater: "只有在你儲存應用時，Habitat才會儲存該ID。",
    nameKnown:
      "該名稱已在Habitat的組織列表中。Habitat既不會變更也看不到Entra中的名稱。",
    nameNew:
      "儲存時會將該名稱新增到Habitat的組織列表。Habitat既不會變更也看不到Entra中的名稱。",
    tenantsLead:
      "以下目錄位於Habitat的組織列表中。Entra不會從Habitat獲取這些目錄。",
    directoryOf: (name) => `目錄ID：${name}`,
    whenSaved: "儲存時",
    savedNow: "目前已儲存",
    stored: (level, kind) => `${level}，${kind}：已儲存。`,
    willSave: (level, kind) => `Habitat將儲存${level}，${kind}。`,
    willList: (name) => `${name}將新增到組織列表。`,
    willListUnnamed: "你的組織的名稱將新增到組織列表。",
    onList: (name) => `${name}已在組織列表中。`,
    after: "儲存後",
  },
  short: {
    full: "完全",
    nosend: "不可傳送",
    drafts: "草稿",
    read: "唯讀",
  },
  app: {
    full: "Open Habitat – 完全",
    nosend: "Open Habitat – 不可傳送",
    drafts: "Open Habitat – 草稿",
    read: "Open Habitat – 唯讀",
  },
  ability: "權限",
  services: {
    microsoft: {
      mail: "Outlook郵件",
      calendar: "Outlook日曆",
      contacts: "聯絡人",
      files: "OneDrive和SharePoint",
      teams: "Teams聊天和頻道",
    },
    google: {
      mail: "Gmail",
      calendar: "Google日曆",
      contacts: "Google通訊錄",
      files: "Google Drive",
    },
    dropbox: { mail: "", calendar: "", contacts: "", files: "Dropbox" },
  },
  reads: "讀取",
  sees: "檢視",
  organises: "整理和起草",
  sends: "傳送",
  changesAndSends: "變更和傳送",
  gmailWarn: "Gmail不區分變更權限和傳送權限",
  editsEvents: "編輯日程",
  inviteAlways: "參與者一定會收到邀請",
  inviteMay: "可以向參與者傳送邀請",
  edits: "編輯",
  editsShares: "編輯，並且可以共享",
  linkWarn: "如果組織允許，任何人都可能可以開啟共享連結",
  shareWarn: "編輯權限包含共享權限",
  shares: "共享",
  yes: "是",
  no: "否",
  appFolderOnly: "僅限應用資料夾",
  whatLevelsAllow: "各級別允許的操作",
  hideLevels: "隱藏級別",
  offered: "可供選用",
  noCredentials: "沒有憑證",
  levelsSet: (n, names) => `已設定${n}/4個級別：${names}`,
  fourLevels: "共四個級別。每個級別在Entra中都是單獨的應用。",
  levelsOf: (names) => `級別：${names}`,
  partlyOffered: (n) => `${n}/4個級別可供選用`,
  createApps: "建立應用…",
  setMissing: "設定缺少的級別…",
  levels: "級別",
  saved: "已儲存：",
  allSet: "四個級別都已有憑證。",
  tick: "勾選現在要設定的級別。系統會逐一引導你完成每個勾選的級別。",
  how: "每個級別在Entra中都是單獨的應用。憑證儲存到伺服器後，該級別即設定完成，無需重複設定。",
  setMark: "已設定",
  setNow: "現在設定",
  begin: (n) => `開始：${n}個級別`,
  chooseLevel: "選擇一個級別",
  cancel: "取消",
  done: "完成",
  close: "關閉",
  remove: "移除",
  removeOf: (level) => `移除「${level}」級別的憑證`,
  unusable: "憑證無效：",
  locked: "此伺服器已關閉通過瀏覽器設定憑證的功能。",
  rail: "本次設定中的應用",
  railItem: (i, app, saved) => `${i}. ${app}${saved ? "，已儲存" : ""}`,
  items: (n) => `${n}項`,
  skipped: (names) => `不在本次設定中：${names}`,
  skippedShort: (n) => `跳過${n}個`,
  stepOf: (n, of) => `第${n}/${of}步`,
  steps: ["註冊應用", "公共客戶端", "權限", "同意授權和憑證"],
  stepperLabel: (title) => `${title}：各項內容`,
  back: "返回",
  save: "儲存",
  saveNext: "儲存並繼續",
  saveNextTo: (level) => `儲存並繼續：${level}`,
  nextStep: "下一步",
  nextStepTo: (title) => `下一步：${title}`,
  next: "下一項",
  nextTo: (name) => `下一項：${name}`,
  saving: "正在儲存…",
  haveApp: "我已有應用",
  copy: (label) => `複製${label}`,
  openList: (name) => `開啟${name}`,
  doneWhen: (rest) => (
    <>
      <strong>完成標誌：</strong>
      {rest}
    </>
  ),
  missing: (what) => (
    <>
      <strong>沒有圖片：</strong>
      {what}。
    </>
  ),
  missingFrom: "圖中顯示的是開啟它的頁面。",
  missingPlatform: "Add Redirect URI › Mobile and desktop applications窗格",
  missingRequest:
    "Request API permissions窗格（Microsoft Graph › Delegated permissions）",
  missingSelect: "Select permissions搜尋框和Add permissions",
  missingConsent: "Grant admin consent確認對話方塊（Yes）",
  alt: {
    register: "Entra：Register an application",
    list: "Entra：App registrations，All applications",
    overview: "Entra：應用的Overview",
    auth: "Entra：應用的Authentication (Preview)",
    perms: "Entra：應用的API permissions",
  },
  doneItem: "完成",
  permissionsName: (n) => `權限（${n}）`,
  pickFirst: (button) => <>在列表上方選擇{button}。</>,
  pickAgain: (list, button) => (
    <>
      返回列表{list}，然後選擇{button}。
    </>
  ),
  roleDeveloper: "至少需要Application Developer角色。",
  roleAdmin:
    "需要Cloud Application Administrator、Application Administrator或Privileged Role Administrator角色。",
  typeName: "輸入名稱",
  ownApp:
    "每個級別都是單獨的應用，因為Microsoft始終會將該應用已獲授予的全部權限賦予每次登入。",
  chooseIfNot: "如果尚未選擇，請選擇",
  singleTenant: "Single tenant only - <組織>",
  orgMasked: "<組織>是你的組織的名稱；圖片中已將其遮蓋。",
  leaveEmpty: (field) => <>將{field}留空。地址會在下一步新增。</>,
  pickBottom: (button) => <>在頁面底部選擇{button}。</>,
  appOpens: (app) => (
    <>Entra會開啟應用{app}：標題為其名稱，左側為該應用自己的選單。</>
  ),
  fromMenu: (item) => <>在應用的左側選單中選擇{item}。</>,
  addRedirect: (add, kind, configure) => (
    <>
      選擇{add}，然後選擇{kind}。在建議的地址中勾選此地址，再選擇{configure}。
    </>
  ),
  publicFlows: (tab, field, enabled, save) => (
    <>
      選擇{tab}分頁。在{field}下選擇{enabled}，然後選擇{save}。
    </>
  ),
  publicDone: (uris, settings, flows) => (
    <>
      {uris}分頁顯示此地址，且{settings}分頁顯示{flows}。
    </>
  ),
  addPermission: (add, graph, kind) => (
    <>
      選擇{add}，然後依次選擇{graph}和{kind}。
    </>
  ),
  oneByOne: (search, add) => (
    <>
      {search}搜尋一次只能查詢一項：請複製、貼上並勾選。最後選擇{add}。
    </>
  ),
  permCount: (n) => `${n}項權限 · 表格中已有User.Read`,
  teamsExisting:
    "如果應用是在支援Teams訊息之前建立的，請為其新增Chat.Read和ChannelMessage.Read.All（「完全」級別還需新增ChatMessage.Send和ChannelMessage.Send），然後重新授予權限。之後，Teams會出現在使用者的卡片上，無需重新登入。",
  teamsSends: "傳送訊息",
  groupRow: (graph) => <>分組行顯示{graph}。</>,
  grant: (grant, yes) => (
    <>
      在同一頁面上選擇{grant}，然後選擇{yes}。
    </>
  ),
  granted: (granted) => <>Status列的每一行都顯示{granted}。</>,
  grantFor: "Grant admin consent for <組織>",
  grantedFor: "Granted for <組織>",
  copyClient: (overview, client) => (
    <>
      在左側選單中選擇{overview}，複製{client}並貼上到此處。
    </>
  ),
  copyTenant: (tenant) => (
    <>複製{tenant}並貼上到此處。四個級別都使用同一個值，因此不會再次詢問。</>
  ),
  knownTenant: (tenant, level) => (
    <>
      四個級別的{tenant}都相同。它已隨「{level}」級別儲存，因此無需複製。
    </>
  ),
  noSecret: "不需要客戶端密碼。",
  ifNoRole: "如果你沒有該角色，請將同意授權連結傳送給擁有該角色的人。",
  linkFills: "貼上憑證後，連結會自動填寫完整。",
  consentLink: "同意授權連結",
  sameClient: (app) =>
    `此ID與應用${app}的ID相同。每個級別都有自己的應用和自己的ID。`,
  kindLabel: "哪些帳號可以連線",
  kindOwn: "僅限自己的組織",
  kindShared: "多個組織",
  kindOwnNote: "這些應用僅供你自己的組織的帳號使用。",
  kindSharedNote:
    "「組織」列表中各組織的管理員核准後，這些應用也可供這些組織使用。與你自己的組織的應用一樣，它們在你自己的Entra中建立。",
  convertLabel: (names) => `你自己的組織的應用（${names}）`,
  convertYes: "將其轉換為多組織應用",
  convertYesNote:
    "應用和ID保持不變，因此現有連線會繼續有效，無需重新登入。可以核准和使用該應用的範圍會擴大。",
  convertNo: "建立新應用",
  convertNoNote: "現有應用繼續僅供你自己的組織使用。",
  convertSteps: ["轉換應用", "儲存"],
  sharedApp: (app, org) => `${app} (${org})`,
  orgUnknown: "<你的組織的名稱>",
  publisherItem: "名稱和釋出者",
  publisherAct:
    "其他組織的管理員核准應用時，會看到應用的名稱和釋出者。名稱應說明由誰運營該服務。",
  orgField: "你的組織的名稱",
  orgHint:
    "將用於應用名稱，並作為你自己的組織的名稱新增到組織列表。此伺服器的使用者可以看到。",
  errOrg: "請輸入組織的名稱（最多64個字元）。",
  renameAct: (branding, name) => (
    <>
      你可以在應用選單的{branding}中，通過{name}變更名稱：
    </>
  ),
  unverified:
    "如果釋出者未經驗證（unverified），請將「組織」中的同意授權連結傳送給其他每個組織的管理員。他們必須核准其組織將使用的每個應用。你自己的組織的核准對其他組織無效。即使釋出者已經過驗證，部分權限仍需要管理員同意。",
  missingPublisher: "其他組織的管理員看到的同意授權頁面",
  missingBranding: "Branding & properties頁面",
  chooseMulti: "開啟選單並選擇",
  multiTenant: "Multiple Entra ID tenants",
  multiNote:
    "不要選擇包含個人Microsoft帳號的選項。在舊版介面中，對應的選項是Accounts in any organizational directory。",
  missingMulti: "Supported account types中的Multiple Entra ID tenants選項",
  findApp: "使用應用的ID在列表中搜尋，然後開啟該應用。",
  missingSupported: "Authentication (Preview) › Supported accounts分頁",
  convertAccounts: (auth, tab, multi) => (
    <>
      在應用的左側選單中選擇{auth}，再選擇{tab}分頁。選擇{multi}。
    </>
  ),
  allowedTenantsItem: "允許的租戶",
  restrictTenants: (only, manage) => (
    <>
      如果已選擇{only}，或者你的組織的政策要求進行限制，請使用該選項。開啟
      {manage}
      並至少新增一個租戶ID。請包括將使用此應用的其他組織。如果只在自己的組織中試用，可以新增你自己的租戶。
    </>
  ),
  allowAllTenants: (all) => (
    <>
      只有在你確實打算允許所有租戶，並且你的組織的政策許可時，才選擇{all}
      。不要僅僅為了能夠儲存而取消限制。
    </>
  ),
  noTenantChoice:
    "如果舊版Entra介面沒有顯示此選項，且政策不要求限制，請繼續。Habitat的「組織」列表是獨立的：新增組織時，請根據需要同時更新該列表，以及Entra中該組織將使用的每個應用的允許租戶。",
  saveAudience: (save) => <>然後選擇{save}。</>,
  cannotSee:
    "此頁面無法檢視Entra，也不知道變更是否已完成。來自其他組織的首次登入會表明結果。",
  uriConflict:
    "如果Entra無法儲存，請先檢查帳號型別和允許的租戶。如果Entra提示Application ID URI不唯一，你可以改為建立新應用。",
  confirmAudience: (multi) => (
    <>
      Entra已儲存帳號型別{multi}
      ，並且在提供該選項的情況下，也已儲存你想要的租戶限制。請在Entra中檢查這兩項。
    </>
  ),
  idsItem: "憑證",
  sameIds:
    "多組織應用使用相同的ID儲存。你自己的組織的連線會繼續有效，無需重新登入。",
  widens:
    "Entra的租戶限制決定了哪些其他組織可以核准和使用該應用。如果允許所有租戶，Entra就不會按租戶進行限制。Habitat僅為其列表中的組織提供服務，但該列表不能代替Entra的限制。",
  notListed: (reason) =>
    `應用已儲存，但你自己的組織未新增到組織列表。${reason}選擇「儲存」可重試。`,
  listUncertain: "回應在傳輸途中丟失，因此無法確認你的組織是否已新增到列表。",
});
