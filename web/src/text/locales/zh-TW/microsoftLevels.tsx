import { formatNumber, locale } from "../../../i18n";
import { microsoftLevelsText } from "../../microsoftLevels";

const count = (n: number) => formatNumber(n);

// Entra's own labels stay in English: the administrator finds them on
// Entra's pages.
export default locale("zh-TW", microsoftLevelsText, {
  title: "Microsoft 365：各等級的應用程式",
  result: {
    own: "自己的組織",
    shared: "多個組織",
    both: "自己的組織 + 多個組織",
    level: (name, kind) => `${name}（${kind}）`,
    rowSaved: "已儲存：",
    listed: (n) => `清單中有${count(n)}個組織`,
    approval: (names) =>
      `需要管理員核准：${names}。Habitat無法得知是否已經核准。`,
    approvalMany: (n) =>
      `有${count(n)}個組織需要管理員核准。Habitat無法得知是否已經核准。`,
    untested: "Habitat還沒有嘗試登入。",
    ownMissing: "組織清單中缺少你自己的組織。",
    resume: (level, step) =>
      `進行中，未儲存：${level}，${step}。點選「等級」可從同一處繼續。`,
    cost: "試用的話，「唯讀」就足夠了。每個等級都是獨立的應用程式，其他組織的管理員需要分別核准。之後可以再新增等級。",
    picked: (n, kind) => `已選擇，未儲存：${count(n)}個等級，${kind}。`,
    costNow: (n, a) => `清單中有${count(n)}個其他組織：需要${count(a)}次核准。`,
    heading: (h) => <>Entra的標題是{h}，就表示你在正確的頁面。</>,
    entraOnly: "Habitat在這個步驟不會儲存任何內容。請在Entra中變更。",
    clientLater: "你儲存應用程式時，Habitat才會儲存這個ID。",
    nameKnown:
      "這個名稱已在Habitat的組織清單中。Habitat不會變更Entra中的名稱，也看不到它。",
    nameNew:
      "儲存時，這個名稱會加入Habitat的組織清單。Habitat不會變更Entra中的名稱，也看不到它。",
    tenantsLead:
      "以下目錄在Habitat的組織清單中。Entra不會從Habitat取得這些目錄。",
    directoryOf: (name) => `目錄ID：${name}`,
    whenSaved: "儲存時",
    savedNow: "目前已儲存",
    stored: (level, kind) => `${level}，${kind}：已儲存。`,
    willSave: (level, kind) => `Habitat會儲存${level}，${kind}。`,
    willList: (name) => `${name}會加入組織清單。`,
    willListUnnamed: "你的組織名稱會加入組織清單。",
    onList: (name) => `${name}已在組織清單中。`,
    after: "儲存後",
  },
  short: {
    full: "完整",
    nosend: "不能傳送",
    drafts: "草稿",
    read: "唯讀",
  },
  app: {
    full: "Open Habitat – 完整",
    nosend: "Open Habitat – 不能傳送",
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
      contacts: "Google聯絡人",
      files: "Google雲端硬碟",
    },
    dropbox: { mail: "", calendar: "", contacts: "", files: "Dropbox" },
  },
  reads: "讀取",
  sees: "查看",
  organises: "整理和撰寫草稿",
  sends: "傳送",
  changesAndSends: "變更和傳送",
  gmailWarn: "Gmail不會區分變更和寄出的權限",
  editsEvents: "編輯活動",
  inviteAlways: "參與者一定會收到邀請",
  inviteMay: "可以寄邀請給參與者",
  edits: "編輯",
  editsShares: "編輯，也可以共用",
  linkWarn: "如果組織允許，任何人都可能開啟共用連結",
  shareWarn: "編輯權限包含共用",
  shares: "共用",
  yes: "是",
  no: "否",
  appFolderOnly: "只限應用程式資料夾",
  whatLevelsAllow: "各等級允許的操作",
  hideLevels: "隱藏等級",
  offered: "已提供",
  noCredentials: "沒有憑證",
  levelsSet: (n, names) => `已設定${n}/4個等級：${names}`,
  fourLevels: "共有四個等級。每個等級在Entra中都是獨立的應用程式。",
  levelsOf: (names) => `等級：${names}`,
  partlyOffered: (n) => `已提供${n}/4個等級`,
  createApps: "建立應用程式…",
  setMissing: "設定缺少的等級…",
  levels: "等級",
  saved: "已儲存：",
  allSet: "四個等級都已有憑證。",
  tick: "勾選現在要設定的等級。每個勾選的等級都會帶你走完整個流程。",
  how: "每個等級在Entra中都是獨立的應用程式。憑證儲存到伺服器後，該等級就設定完成，不必再做一次。",
  setMark: "已設定",
  setNow: "現在設定",
  begin: (n) => `開始：${n}個等級`,
  chooseLevel: "選擇等級",
  cancel: "取消",
  done: "完成",
  close: "關閉",
  remove: "移除",
  removeOf: (level) => `移除「${level}」等級的憑證`,
  unusable: "憑證無效：",
  locked: "此伺服器已關閉從瀏覽器設定憑證的功能。",
  rail: "這次設定的應用程式",
  railItem: (i, app, saved) => `${i}. ${app}${saved ? "，已儲存" : ""}`,
  items: (n) => `${n}項`,
  skipped: (names) => `不在這次設定中：${names}`,
  skippedShort: (n) => `略過${n}個`,
  stepOf: (n, of) => `步驟${n}/${of}`,
  steps: ["註冊應用程式", "公用用戶端", "權限", "同意和憑證"],
  stepperLabel: (title) => `${title}：項目`,
  back: "返回",
  save: "儲存",
  saveNext: "儲存並繼續",
  saveNextTo: (level) => `儲存並繼續：${level}`,
  nextStep: "下一步",
  nextStepTo: (title) => `下一步：${title}`,
  next: "下一項",
  nextTo: (name) => `下一項：${name}`,
  saving: "正在儲存…",
  haveApp: "我已經有應用程式",
  copy: (label) => `複製${label}`,
  openList: (name) => `開啟${name}`,
  doneWhen: (rest) => (
    <>
      <strong>完成條件：</strong>
      {rest}
    </>
  ),
  alt: {
    allowedTenants: "Entra：允許所有租用戶，或列出要允許的租用戶。",
    register: "Entra：Register an application",
    list: "Entra：App registrations，All applications",
    overview: "Entra：應用程式的Overview",
    auth: "Entra：應用程式的Authentication (Preview)",
    perms: "Entra：應用程式的API permissions",
  },
  doneItem: "完成",
  permissionsName: (n) => `權限（${n}）`,
  pickFirst: (button) => <>選擇清單上方的{button}。</>,
  pickAgain: (list, button) => (
    <>
      返回清單{list}，然後選擇{button}。
    </>
  ),
  roleDeveloper: "至少需要Application Developer角色。",
  roleAdmin:
    "需要Cloud Application Administrator、Application Administrator或Privileged Role Administrator角色。",
  typeName: "輸入名稱",
  ownApp:
    "每個等級都是獨立的應用程式，因為Microsoft一律會把應用程式獲得的所有權限授予每次登入。",
  chooseIfNot: "選擇以下項目（如果尚未選取）",
  singleTenant: "Single tenant only - <組織>",
  orgMasked: "<組織>是你的組織名稱，圖片中已經遮住。",
  leaveEmpty: (field) => <>將{field}留空。位址會在下一步加入。</>,
  pickBottom: (button) => <>選擇頁面底部的{button}。</>,
  appOpens: (app) => (
    <>Entra會開啟應用程式{app}：標題是它的名稱，左側是它自己的選單。</>
  ),
  fromMenu: (item) => <>在應用程式的左側選單選擇{item}。</>,
  addRedirect: (add, kind, configure) => (
    <>
      選擇{add}，再選擇{kind}。勾選這個位址並選擇{configure}。
      如果預覽中沒有此平台，請使用<b>Authentication › Add a platform</b>。
    </>
  ),
  permissionsPage: (item) => (
    <>
      在<b>App registrations</b>中開啟{item}。若要限制登入，請在
      <b>Enterprise applications › Properties</b>中為同一個應用程式設定
      <b>Assignment required?</b>。
    </>
  ),
  publicFlows: (tab, field, enabled, save) => (
    <>
      選擇{tab}分頁。在{field}下選擇{enabled}，然後選擇{save}。
    </>
  ),
  publicDone: (uris, settings, flows) => (
    <>
      {uris}分頁顯示這個位址，而且{settings}分頁顯示{flows}。
    </>
  ),
  addPermission: (add, graph, kind) => (
    <>
      選擇{add}，然後依序選擇{graph}和{kind}。
    </>
  ),
  oneByOne: (search, add) => (
    <>
      {search}搜尋一次只能找一項：複製、貼上，然後勾選。最後選擇{add}。
    </>
  ),
  permCount: (n) => `${n}項權限 · 表格中已經有User.Read`,
  teamsExisting:
    "如果應用程式是在支援Teams訊息之前建立的，請為它加入Chat.Read和ChannelMessage.Read.All（「完整」等級還要加入ChatMessage.Send和ChannelMessage.Send），然後重新授予權限。之後Teams就會出現在使用者的卡片上，不必重新登入。",
  teamsSends: "傳送訊息",
  groupRow: (graph) => <>群組列顯示{graph}。</>,
  grant: (grant, yes) => (
    <>
      在同一個頁面選擇{grant}，然後選擇{yes}。
    </>
  ),
  granted: (granted) => <>Status欄的每一列都顯示{granted}。</>,
  grantFor: "Grant admin consent for <組織>",
  grantedFor: "Granted for <組織>",
  copyClient: (overview, client) => (
    <>
      在左側選單選擇{overview}，複製{client}並貼到這裡。
    </>
  ),
  copyTenant: (tenant) => (
    <>複製{tenant}並貼到這裡。四個等級都相同，因此不會再詢問。</>
  ),
  knownTenant: (tenant, level) => (
    <>
      四個等級的{tenant}都相同。它已經隨「{level}」等級儲存，因此不必複製。
    </>
  ),
  noSecret: "此應用程式不需要密鑰或憑證。",
  opening: "正在開啟…",
  consentReturn:
    "如果 Microsoft 尚未驗證此應用程式的發行者身分，可能會顯示「Unverified」。核准前，請將連結中的 client_id 與 Entra 中的應用程式 (用戶端) ID 核對，或透過其他管道向網站管理員確認該 ID。若 ID 或要求的權限與所選的存取層級不符，請勿核准。核准後，Microsoft 的 nativeclient 頁面可能會顯示網路釣魚警告及「This is not the right page」。這是此重新導向的正常情況。請關閉頁面，不要分享其位址。",
  ifNoRole: "如果你沒有這個角色，請將同意連結傳給有這個角色的人。",
  linkFills: "貼上憑證後，連結就會自動補齊。",
  consentLink: "同意連結",
  sameClient: (app) =>
    `這個ID與應用程式${app}相同。每個等級都有自己的應用程式和ID。`,
  kindLabel: "哪些帳號可以連接",
  kindOwn: "只限自己的組織",
  kindShared: "多個組織",
  kindOwnNote: "這些應用程式只供你自己組織的帳號使用。",
  kindSharedNote:
    "「組織」清單上的組織，在各自的管理員核准後也能使用這些應用程式。它們和你自己組織的應用程式一樣，都在你自己的Entra中建立。",
  convertLabel: (names) => `你自己組織的應用程式（${names}）`,
  convertYes: "轉換為多組織應用程式",
  convertYesNote:
    "應用程式和ID不變，因此目前的連線會繼續運作，不必重新登入。能核准和使用應用程式的對象會擴大。",
  convertNo: "建立新的應用程式",
  convertNoNote: "目前的應用程式仍然只供你自己的組織使用。",
  convertSteps: ["轉換應用程式", "儲存"],
  sharedApp: (app, org) => `${app} (${org})`,
  orgUnknown: "<你的組織名稱>",
  publisherItem: "名稱和發行者",
  publisherAct:
    "其他組織的管理員核准應用程式時，會看到名稱和發行者。名稱應該讓人知道是誰在經營這項服務。",
  orgField: "你的組織名稱",
  orgHint:
    "會用在應用程式的名稱中，並作為你自己的組織名稱加入組織清單。此伺服器的使用者看得到。",
  errOrg: "請輸入組織名稱（最多64個字元）。",
  renameAct: (branding, name) => (
    <>
      名稱可以在應用程式選單的{branding}中，於{name}欄位變更：
    </>
  ),
  unverified:
    "如果發行者未經驗證（unverified），請將「組織」中的同意連結傳給其他每個組織的管理員。他們必須核准自己組織要使用的每個應用程式。你自己組織的核准不適用於其他組織。即使發行者已通過驗證，部分權限仍然需要管理員同意。",
  chooseMulti: "開啟選單，然後選擇",
  multiTenant: "Multiple Entra ID tenants",
  multiNote:
    "不是包含個人Microsoft帳號的那個選項。在舊版畫面中，相同的選項是Accounts in any organizational directory。",
  findApp: "用應用程式的ID搜尋清單，然後開啟它。",
  convertAccounts: (auth, tab, multi) => (
    <>
      在應用程式的左側選單選擇{auth}，再選擇{tab}分頁。選擇{multi}。
    </>
  ),
  tenantsIllustration: "示意圖中的租用戶皆為虛構。",
  allowedTenantsItem: "允許的租用戶",
  restrictTenants: (only, manage) => (
    <>
      如果已經選取{only}，或你組織的政策要求限制，請使用這個選項。開啟{manage}
      ，並加入至少一個租用戶ID。請包含將使用此應用程式的其他組織。如果只在自己的組織試用，可以加入自己的租用戶。
    </>
  ),
  allowAllTenants: (all) => (
    <>
      只有在你確實要允許所有租用戶，而且組織政策許可時，才選擇{all}
      。不要只為了能夠儲存而移除限制。
    </>
  ),
  noTenantChoice:
    "如果舊版Entra畫面沒有這個選項，而政策也不要求限制，請繼續。Habitat的「組織」清單是另外一份：新增組織時，請視需要同時更新這份清單，以及Entra中該組織要使用的每個應用程式所允許的租用戶。",
  saveAudience: (save) => (
    <>如果限制存取，清單為空時無法儲存。然後選擇{save}。</>
  ),
  cannotSee:
    "這個頁面看不到Entra，也不知道變更是否已完成。其他組織第一次登入時才會知道。",
  uriConflict:
    "如果Entra無法儲存，請先檢查帳號類型和允許的租用戶。如果Entra回報Application ID URI不是唯一的，你可以改為建立新的應用程式。",
  confirmAudience: (multi) => (
    <>
      Entra已儲存帳號類型{multi}
      ；如果有租用戶限制的選項，也已儲存你要的限制。請在Entra中檢查這兩項。
    </>
  ),
  idsItem: "憑證",
  sameIds:
    "多組織應用程式會以相同的ID儲存。你自己組織的連線會繼續運作，不必重新登入。",
  widens:
    "Entra的租用戶限制決定哪些其他組織可以核准和使用應用程式。如果允許所有租用戶，Entra就不會依租用戶限制。Habitat只服務清單上的組織，但這份清單不能取代Entra的限制。",
  notListed: (reason) =>
    `應用程式已儲存，但你自己的組織沒有加入組織清單。${reason}選擇「儲存」會再試一次。`,
  listUncertain: "回應在途中遺失，因此無法確定你的組織是否已加入清單。",
});
