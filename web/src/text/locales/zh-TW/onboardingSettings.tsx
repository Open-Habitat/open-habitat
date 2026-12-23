import { locale } from "../../../i18n";
import { onboardingSettingsText } from "../../onboardingSettings";

export default locale("zh-TW", onboardingSettingsText, {
  modes: {
    preselected: "預先選擇",
    auto: "自動獲取",
    skip: "跳過此步驟",
  },
  listLabel: {
    preselected: "預先選擇的程式碼儲存庫",
    auto: "自動獲取的程式碼儲存庫",
    skip: "在背景匯入的程式碼儲存庫",
  },
  listHint: {
    preselected: "在使用者的程式碼儲存庫選擇器中已預先選中。",
    auto: "使用者登入GitHub後立即獲取。使用者還可以選擇更多。",
    skip: "可選。在背景匯入，不顯示程式碼儲存庫步驟。",
  },
  repos: (n) => `${n}個預設程式碼儲存庫`,
  effectPreselected: (w) =>
    `程式碼儲存庫選擇器開啟時，已選中${w}。使用者可以取消選擇，並選擇其他程式碼儲存庫。`,
  effectPreselectedNone: "程式碼儲存庫選擇器開啟時，沒有預先選中的專案。",
  effectAuto: (w) =>
    `使用者登入GitHub後立即獲取${w}。使用者可以在程式碼儲存庫選擇器中選擇更多。`,
  effectAutoNone:
    "不會自動獲取任何內容。請至少新增一個程式碼儲存庫，否則選擇器開啟時沒有可獲取的內容。",
  effectSkip: (w) =>
    `不顯示程式碼儲存庫步驟。系統會在背景匯入${w}，並在流程的「程式碼儲存庫」行中說明。`,
  effectSkipNone:
    "不顯示程式碼儲存庫步驟，也不獲取任何內容。以後可以從工作區檢視中獲取程式碼儲存庫。",
  hintPreselected: (n) => `預先選擇${n}個`,
  personChooses: "由使用者選擇",
  hintAuto: (n) => `自動獲取${n}個`,
  nothingToFetch: "沒有可獲取的內容",
  hintSkip: (n) => `跳過 · 匯入${n}個`,
  skipped: "跳過",
  how: {
    chatgpt: "在OpenAI的頁面上使用短程式碼登入。使用量計入訂閱。",
    claude: "在Claude的頁面上登入，再將程式碼帶回此處。使用量計入訂閱。",
    openai_key: "使用者貼上自己的金鑰。OpenAI會對使用量收費。",
    anthropic_key: "使用者貼上自己的金鑰。Anthropic會對使用量收費。",
    deepseek_key: "使用者貼上自己的金鑰。DeepSeek會對使用量收費。",
  },
  aiSiteKey: (key) => `跳過 · 網站的${key ? key : ""}金鑰`,
  aiDefault: (name) => `預設：${name}`,
  hiddenUnoffered: "已隱藏 · 未提供",
  required: "必需",
  optional: "可跳過",
  repositories: "程式碼儲存庫",
  ai: "AI帳號",
  addIntegration: "新增整合",
  route: "新使用者的流程",
  routeSteps: "初始設定步驟，順序固定",
  signIn: "登入",
  newStep: "AI帳號之前的新步驟",
  personSees: "使用者會看到：",
  repoMode: "程式碼儲存庫的初始方式",
  defaultRepos: "預設程式碼儲存庫：",
  private: "私有",
  removeRepo: (name) => `從預設程式碼儲存庫中移除${name}`,
  remove: "移除",
  noDefaults: "沒有預設程式碼儲存庫。",
  maxDefaults: (n) => `預設程式碼儲存庫最多${n}個。`,
  addRepo: "新增預設程式碼儲存庫…",
  accessRule:
    "僅當用戶自己的GitHub帳號有權存取某個程式碼儲存庫時，才會獲取它。否則會將其略去，且不向使用者顯示其名稱。",
  notOffered: "未提供",
  unknown: "狀態未知",
  requiredOf: (name) => `${name}：是否必需`,
  removeIntegration: (name) => `從初始設定中移除${name}`,
  hiddenNotOffered:
    "此伺服器未提供該整合，因此對新使用者隱藏此步驟。提供該整合後，此步驟會重新顯示。",
  hiddenUnknown:
    "無法讀取整合的狀態。只有當該整合可供使用時，新使用者才會看到此步驟。",
  nothingShown: "無內容。不顯示此步驟。",
  requiredEffect: (name) =>
    `${name}是單獨的一步，不能跳過。此步驟不會妨礙使用工作區。`,
  optionalEffect: (name) => `建議將${name}作為單獨的一步；使用者可以跳過。`,
  addIntro:
    "每個新增的整合都是AI帳號之前的單獨一步。整合在流程中的順序與「整合」頁面上的相同。只能新增可供使用的整合。",
  noneReady: "尚未新增的整合中，沒有可供使用的。",
  add: "新增",
  way: "方式",
  aiWay: "AI帳號的接入方式",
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
  untilStored: "在儲存金鑰之前，使用者看到的步驟與先前相同。",
  allOptions: "所有AI選項並列顯示，由使用者選擇。",
  onlyOption: (name) =>
    `僅顯示${name}。其他選項可通過「› 使用其他AI服務」連結開啟。`,
  addLater:
    "使用者以後可以在「設定 › AI」中新增其他帳號。如果使用者已有可用的憑證，會跳過AI步驟。",
  stepSettings: (step) => `${step}：設定`,
  yourSettings: "你的設定",
  githubStep:
    "每個人都從登入自己的GitHub帳號開始。登入用於識別使用者身分，並讓使用者自己的工具可以存取其程式碼儲存庫。此步驟無法變更。",
  integrationGone: "該整合已不在初始設定中。",
  saving: "正在儲存…",
  saved: "已儲存",
  savesAtOnce: "變更會立即儲存。",
  notSaved: "未儲存",
  refused: (text) => `變更未儲存。${text}`,
  conflict:
    "在你開啟初始設定之後，其他地方對其進行了變更。你最近的變更未儲存。請載入目前版本，然後重新變更。",
  uncertain:
    "無法確認是否已儲存。變更可能已經儲存。請先載入目前版本，再繼續操作。",
  reloadCurrent: "載入目前版本",
  lede: "新使用者首次登入時經歷的流程。步驟順序固定。變更會立即儲存，並應用於下一次新的初始設定；已加入的使用者不受影響。",
  ledeWithSiteText:
    "步驟順序固定。其他設定會立即儲存，並應用於下一位使用者的初始設定。網站規則需要單獨儲存，已加入的使用者也能看到。",
  showPreview: "顯示使用者的檢視",
  inPanel: "設定位於預覽的側邊窗格中。",
  previewNote: "變更會立即顯示在預覽中，並使預覽重新開始。變更也會立即儲存。",
  signedIn: "已登入",
  siteFetches: (n) => `網站會獲取${n}個程式碼儲存庫`,
  chooseRepos: "選擇要獲取的GitHub程式碼儲存庫",
  chooseReposLead:
    "選擇你想在這裡使用的程式碼儲存庫。它們會在背景獲取併成為工作區。",
  alreadyFetches: (n) =>
    `網站已經會為你獲取${n}個程式碼儲存庫。在這裡只需選擇其他要新增的程式碼儲存庫。`,
  preselectedFor: (n) => `網站已預先選擇${n}個程式碼儲存庫。你可以取消選擇。`,
  siteFetchesShort: "由網站獲取",
  previewOnlyDefaults:
    "預覽僅顯示網站的預設程式碼儲存庫。使用者還會看到自己的程式碼儲存庫，但看不到自己無權存取的預設程式碼儲存庫。",
  continue: "繼續",
  connectOwn: (name) =>
    `如果你的代理需要使用${name}中的資料，請連線你自己的${name}帳號。`,
  later: (place) => `你也可以稍後在「設定 › ${place}」中進行此操作。`,
  connect: "連線…",
  continuePreview: "繼續（預覽）",
  continueWithout: "不使用帳號，繼續",
  signInAi: "登入AI服務",
  saveKey: "儲存金鑰",
  signInEllipsis: "登入…",
  ready: "準備就緒",
  workspacesNext: "接下來會開啟使用者的工作區。",
  previewTitle: "預覽：新使用者的檢視",
  preview: "預覽",
  previewLead: "新使用者看到的初始設定如下。預覽中的操作不會儲存。",
  device: "預覽裝置",
  desktop: "電腦",
  phone: "手機",
  restart: "重新開始",
  closePreview: "關閉預覽",
  yourSettingsPanel: "你的設定",
  addDefault: "新增預設程式碼儲存庫",
  finderLead:
    "你看到的是自己的GitHub程式碼儲存庫。新使用者的存取權限會通過其自己的帳號檢查。再次選擇已選中的程式碼儲存庫即可將其移除。",
  githubFault: "GitHub連線不可用，因此無法檢查名稱。",
  githubSilent: "GitHub沒有回應，因此無法檢查名稱。",
  typeName:
    "你仍可按「擁有者/程式碼儲存庫」的格式輸入名稱來新增預設程式碼儲存庫；存取權限會通過每位新使用者自己的帳號檢查。",
  loadFailed: "無法載入初始設定的配置。",
  reload: "重新載入",
  loading: "正在載入初始設定的配置…",
  refusals: {
    version_conflict:
      "在你開啟初始設定之後，其他地方對其進行了變更。請載入目前版本，然後重新變更。",
    invalid_repository_name:
      "有預設程式碼儲存庫不符合「擁有者/程式碼儲存庫」的格式。",
    invalid_instructions: "給代理的指令過長，或包含非純文本字元。",
    duplicate_default: "列表中有重複的預設程式碼儲存庫。",
    duplicate_destination:
      "有兩個預設程式碼儲存庫名稱相同，但擁有者不同。只能為使用者獲取其中一個。",
    unknown_provider: "整合列表對伺服器無效。",
    duplicate_provider: "整合列表對伺服器無效。",
    site_key_unavailable: "尚未儲存網站金鑰。",
    site_key_stored: "網站金鑰正在使用。請先移除金鑰，再變更方式。",
    invalid_key: "該金鑰對所選服務無效。",
    anthropic_workspace_key_required:
      "此Anthropic金鑰未限定於單個工作區。請在Claude Console中選擇一個工作區，並使用限定於該工作區的金鑰。",
    onboarding_world_conflict:
      "此服務不在伺服器設定的模型範圍內。請檢查「伺服器」設定，並選擇該範圍內的服務。",
    admin_required: "你的管理員權限已被移除。",
    csrf_denied: "登入工作階段已失效。請重新載入頁面。",
    origin_denied: "登入工作階段已失效。請重新載入頁面。",
  },
  tooManyDefaults: (n) => `預設程式碼儲存庫最多${n}個。`,
  refusedDefault: "伺服器未接受該變更。",
  chosen: "✓ 已選擇",
  defaultReposCount: (n, max) => `${n} / ${max}個預設程式碼儲存庫`,
  done: "完成",
  instructions: "代理指示",
  noteHintNone: "僅Habitat的問題",
  noteHintOwn: "自定義指令",
  noteHintHidden: (n) => ` · 已隱藏${n}個`,
  noteLead:
    "在最後一步，使用者會與自己的代理開始對話，代理會為使用者寫一份備忘，並在之後始終首先讀取它。你可以在這裡告訴代理要詢問和說明什麼。代理會用自己的話提問，一次只問一件事。",
  habitatHead: "Habitat的問題",
  habitatLead: "Habitat預設會詢問這些問題。代理不會詢問已隱藏的問題。",
  questionNames: {
    language: "代理使用哪種語言回答",
    style: "使用者希望得到什麼樣的回答",
    ask: "哪些事代理必須先詢問才能做",
    own: "代理應瞭解使用者的哪些情況，由使用者用自己的話說明",
  },
  hideQuestion: "隱藏",
  showQuestion: "顯示",
  hideNamed: (q) => `隱藏：${q}`,
  showNamed: (q) => `顯示：${q}`,
  hiddenTag: "已隱藏",
  siteHead: "備忘對話的指令",
  siteLead:
    "像向新同事介紹情況一樣書寫：代理應瞭解什麼、為什麼需要了解，以及應主動說明什麼。請使用純文本，並只用一種語言。",
  siteLabel: "指令",
  sitePlaceholder:
    "例如：詢問使用者在哪個團隊。我們的規定是所有變更都要經過審查；請說明這一點，並寫入備忘。",
  siteCount: (n, max) => `${n} / ${max}個字元`,
  compiled: "代理收到的內容",
  compiledLead:
    "這是使用者在對話開始時看到併傳送給代理的完整文本。Habitat始終會新增基本規則：一次只問一件事，任何問題都可以跳過，並且只有在使用者同意後才寫入備忘。",
  noteEffect: "變更適用於從現在起開始的對話。已寫好的備忘不受影響。",
});
