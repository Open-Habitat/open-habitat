import { locale } from "../../../i18n";
import { onboardingSettingsText } from "../../onboardingSettings";

export default locale("zh-TW", onboardingSettingsText, {
  modes: {
    preselected: "預先選取",
    auto: "自動取得",
    skip: "略過此步驟",
  },
  listLabel: {
    preselected: "預先選取的儲存庫",
    auto: "自動取得的儲存庫",
    skip: "在背景匯入的儲存庫",
  },
  listHint: {
    preselected: "在使用者的儲存庫選擇畫面中已預先選取。",
    auto: "使用者登入GitHub後立即取得。使用者可以再選擇其他儲存庫。",
    skip: "選填。在背景匯入，不會顯示儲存庫步驟。",
  },
  repos: (n) => `${n}個預設儲存庫`,
  effectPreselected: (w) =>
    `開啟儲存庫選擇畫面時，已預先選取${w}。使用者可以取消選取，並選擇其他儲存庫。`,
  effectPreselectedNone: "開啟儲存庫選擇畫面時，不會預先選取任何項目。",
  effectAuto: (w) =>
    `使用者登入GitHub後會立即取得${w}。使用者可以在儲存庫選擇畫面再選擇其他儲存庫。`,
  effectAutoNone:
    "不會自動取得任何內容。請至少新增一個儲存庫，否則開啟選擇畫面時沒有可以取得的項目。",
  effectSkip: (w) =>
    `不顯示儲存庫步驟。系統會在背景匯入${w}，並在流程的「儲存庫」列中說明。`,
  effectSkipNone:
    "不顯示儲存庫步驟，也不會取得任何內容。之後可以從工作區頁面取得儲存庫。",
  hintPreselected: (n) => `預先選取${n}個`,
  personChooses: "由使用者選擇",
  hintAuto: (n) => `自動取得${n}個`,
  nothingToFetch: "沒有可以取得的項目",
  hintSkip: (n) => `略過 · 匯入${n}個`,
  skipped: "略過",
  how: {
    chatgpt: "在OpenAI的頁面以簡短的驗證碼登入。用量包含在訂閱中。",
    claude: "在Claude的頁面登入，再將驗證碼貼回這裡。用量包含在訂閱中。",
    openai_key: "使用者貼上自己的金鑰。OpenAI會依用量收費。",
    anthropic_key: "使用者貼上自己的金鑰。Anthropic會依用量收費。",
    deepseek_key: "使用者貼上自己的金鑰。DeepSeek會依用量收費。",
  },
  aiSiteKey: (key) => `略過 · 網站的${key}金鑰`,
  aiDefault: (name) => `預設：${name}`,
  hiddenUnoffered: "已隱藏 · 未提供",
  required: "必要",
  optional: "可略過",
  repositories: "儲存庫",
  ai: "AI帳號",
  addIntegration: "新增整合",
  route: "新使用者的流程",
  routeSteps: "初始設定步驟，順序固定",
  signIn: "登入",
  newStep: "AI帳號之前的新步驟",
  personSees: "使用者會看到：",
  repoMode: "儲存庫的初始方式",
  defaultRepos: "預設儲存庫：",
  private: "私人",
  removeRepo: (name) => `從預設儲存庫中移除${name}`,
  remove: "移除",
  noDefaults: "沒有預設儲存庫。",
  maxDefaults: (n) => `預設儲存庫最多${n}個。`,
  addRepo: "新增預設儲存庫…",
  accessRule:
    "只有在使用者自己的GitHub帳號有權存取時，才會取得該儲存庫。否則會略過，而且不會向使用者顯示名稱。",
  notOffered: "未提供",
  unknown: "狀態不明",
  requiredOf: (name) => `${name}：必要`,
  removeIntegration: (name) => `從初始設定中移除${name}`,
  hiddenNotOffered:
    "此伺服器未提供這項整合，因此新使用者看不到這個步驟。提供整合後，步驟就會重新顯示。",
  hiddenUnknown:
    "無法讀取整合的狀態。只有在整合可供使用時，新使用者才會看到這個步驟。",
  nothingShown: "沒有內容。不會顯示這個步驟。",
  requiredEffect: (name) =>
    `${name}是獨立的步驟，無法略過。這個步驟不會妨礙使用工作區。`,
  optionalEffect: (name) => `會以獨立的步驟建議連接${name}，使用者可以略過。`,
  addIntro:
    "每項新增的整合都是AI帳號之前的獨立步驟。整合在流程中的順序與「整合」頁面相同。只能新增已可供使用的整合。",
  noneReady: "尚未新增的整合都還無法使用。",
  add: "新增",
  way: "方式",
  aiWay: "AI帳號的設定方式",
  wayDefault: "預設",
  waySiteKey: "網站金鑰",
  defaultFor: "新使用者的預設選項",
  keySet: (name, suffix) => (
    <>
      已設定{name}金鑰{suffix}。
    </>
  ),
  keyNotSet: "尚未設定金鑰。",
  changeKey: "更換或移除AI金鑰",
  setKey: "設定AI金鑰",
  noAiStep: (name) => `沒有AI步驟：代理使用網站的${name}金鑰。`,
  untilStored: "儲存金鑰之前，使用者看到的步驟和先前相同。",
  allOptions: "並列顯示所有AI選項，由使用者選擇。",
  onlyOption: (name) => `只顯示${name}。其他選項在「› 使用其他AI服務」連結中。`,
  addLater:
    "使用者之後可以到「設定 › AI」新增其他帳號。如果使用者已有可用的憑證，就會略過AI步驟。",
  stepSettings: (step) => `${step}：設定`,
  yourSettings: "你的設定",
  githubStep:
    "每個人都從登入自己的GitHub帳號開始。登入會識別使用者身分，並讓使用者自己的工具存取其儲存庫。這個步驟無法變更。",
  integrationGone: "這項整合已不在初始設定中。",
  saving: "正在儲存…",
  saved: "已儲存",
  savesAtOnce: "變更會立即儲存。",
  notSaved: "未儲存",
  refused: (text) => `未儲存變更。${text}`,
  conflict:
    "你開啟初始設定後，有人在其他地方變更了設定。你最近的變更沒有儲存。請載入目前版本，再重新變更。",
  uncertain: "無法確認是否已儲存，變更可能已經儲存。請先載入目前版本再繼續。",
  reloadCurrent: "載入目前版本",
  lede: "新使用者第一次登入時會經過的流程。步驟順序固定。變更會立即儲存，並套用於下一次新的初始設定；已加入的使用者不受影響。",
  ledeWithSiteText:
    "步驟順序固定。其他設定會立即儲存，並套用於下一位使用者的初始設定。網站規則需要另外儲存，已加入的使用者也看得到。",
  showPreview: "顯示使用者看到的畫面",
  inPanel: "設定位於預覽的側邊面板。",
  previewNote: "變更會立即顯示在預覽中，並讓預覽從頭開始。變更也會立即儲存。",
  signedIn: "已登入",
  siteFetches: (n) => `網站會取得${n}個儲存庫`,
  chooseRepos: "選擇要取得的GitHub儲存庫",
  chooseReposLead:
    "選擇你想在這裡使用的儲存庫。系統會在背景取得，並建立為工作區。",
  alreadyFetches: (n) =>
    `網站已經會為你取得${n}個儲存庫。這裡只需要選擇其他想加入的儲存庫。`,
  preselectedFor: (n) => `網站已預先選取${n}個儲存庫。你可以取消選取。`,
  siteFetchesShort: "由網站取得",
  previewOnlyDefaults:
    "預覽只顯示網站的預設儲存庫。使用者還會看到自己的儲存庫，但不會看到自己無權存取的預設儲存庫。",
  continue: "繼續",
  connectOwn: (name) =>
    `如果你的代理需要使用${name}中的資料，請連接你自己的${name}帳號。`,
  later: (place) => `你可以之後再到「設定 › ${place}」進行這項設定。`,
  connect: "連接…",
  continuePreview: "繼續（預覽）",
  continueWithout: "不連接帳號，直接繼續",
  signInAi: "登入AI服務",
  saveKey: "儲存金鑰",
  signInEllipsis: "登入…",
  ready: "準備就緒",
  workspacesNext: "接下來會開啟使用者的工作區。",
  previewTitle: "預覽：新使用者看到的畫面",
  preview: "預覽",
  previewLead: "這是新使用者看到的初始設定。在預覽中的操作不會儲存。",
  device: "預覽裝置",
  desktop: "電腦",
  phone: "手機",
  restart: "從頭開始",
  closePreview: "關閉預覽",
  yourSettingsPanel: "你的設定",
  addDefault: "新增預設儲存庫",
  finderLead:
    "這裡顯示的是你自己的GitHub儲存庫。新使用者的存取權會以他們自己的帳號檢查。再次選擇已選取的儲存庫，即可將它移除。",
  githubFault: "GitHub連線無法使用，因此無法檢查名稱。",
  githubSilent: "GitHub沒有回應，因此無法檢查名稱。",
  typeName:
    "你仍然可以用「擁有者/儲存庫」的格式輸入名稱，新增預設儲存庫；存取權會以每位新使用者自己的帳號檢查。",
  loadFailed: "無法載入初始設定的選項。",
  reload: "重新載入",
  loading: "正在載入初始設定的選項…",
  refusals: {
    version_conflict:
      "你開啟初始設定後，有人在其他地方變更了設定。請載入目前版本，再重新變更。",
    invalid_repository_name: "有一個預設儲存庫不符合「擁有者/儲存庫」的格式。",
    invalid_instructions: "給代理的指示太長，或包含非純文字的字元。",
    duplicate_default: "清單中有重複的預設儲存庫。",
    duplicate_destination:
      "有兩個預設儲存庫名稱相同，但擁有者不同。只能為使用者取得其中一個。",
    unknown_provider: "伺服器不接受這份整合清單。",
    duplicate_provider: "伺服器不接受這份整合清單。",
    site_key_unavailable: "尚未儲存網站金鑰。",
    site_key_stored: "網站金鑰正在使用中。請先移除金鑰，再變更方式。",
    invalid_key: "這組金鑰不適用於所選的服務。",
    anthropic_workspace_key_required:
      "這組Anthropic金鑰沒有限定於單一工作區。請在Claude Console選擇工作區，並使用限定於該工作區的金鑰。",
    onboarding_rules_conflict:
      "本站規則排除了此服務。請選擇允許的服務，或變更規則。",
    site_rules_unavailable: "無法讀取本站規則，因此AI服務已暫停。",
    onboarding_world_conflict:
      "這項服務不在伺服器設定的模型範圍內。請檢查「伺服器」設定，並選擇範圍內的服務。",
    admin_required: "你的管理員權限已被移除。",
    csrf_denied: "登入工作階段已失效。請重新載入頁面。",
    origin_denied: "登入工作階段已失效。請重新載入頁面。",
  },
  tooManyDefaults: (n) => `預設儲存庫最多${n}個。`,
  refusedDefault: "伺服器不接受這項變更。",
  chosen: "✓ 已選取",
  defaultReposCount: (n, max) => `${n} / ${max}個預設儲存庫`,
  done: "完成",
  instructions: "代理指示",
  noteHintNone: "只有Habitat的問題",
  noteHintOwn: "自訂指示",
  noteHintHidden: (n) => ` · 已隱藏${n}個`,
  noteLead:
    "在最後一個步驟，使用者會開始和代理對話，代理會為使用者寫一份每次都會先讀取的筆記。你可以在這裡告訴代理該詢問和說明什麼。代理會用自己的話提問，一次只問一件事。",
  habitatHead: "Habitat的問題",
  habitatLead: "Habitat預設會詢問這些問題。代理不會詢問已隱藏的問題。",
  questionNames: {
    language: "代理用哪種語言回答",
    style: "使用者想要什麼樣的回答",
    ask: "哪些事代理必須先詢問才能做",
    own: "代理應該知道關於使用者的哪些事，由使用者用自己的話說明",
  },
  hideQuestion: "隱藏",
  showQuestion: "顯示",
  hideNamed: (q) => `隱藏：${q}`,
  showNamed: (q) => `顯示：${q}`,
  hiddenTag: "已隱藏",
  siteHead: "筆記對話的指示",
  siteLead:
    "就像向新同事交代工作一樣寫：代理應該了解什麼、為什麼，以及哪些事該主動說明。請使用純文字，並只用一種語言。",
  siteLabel: "指示",
  sitePlaceholder:
    "例如：詢問使用者屬於哪個團隊。我們的規定是所有變更都要經過審查；請說明這一點，並寫進筆記。",
  siteCount: (n, max) => `${n} / ${max}個字元`,
  compiled: "代理收到的內容",
  compiledLead:
    "這是使用者會看到，並在對話開始時傳送給代理的完整文字。Habitat一律會加上基本規則：一次只問一件事、任何問題都可以略過，而且要等使用者同意後才會寫入筆記。",
  noteEffect: "變更會套用於從現在起開始的對話。已寫好的筆記不受影響。",
});
