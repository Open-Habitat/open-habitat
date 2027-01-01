import { locale } from "../../../i18n";
import { integrationsText, integrationUnitsText } from "../../integrations";

locale("zh-TW", integrationsText, {
  providers: {
    zoom: { name: "Zoom", site: "Zoom", gen: "Zoom", ill: "Zoom" },
    atlassian: {
      name: "Atlassian",
      site: "Atlassian",
      gen: "Atlassian",
      ill: "Atlassian",
    },
    trello: { name: "Trello", site: "Trello", gen: "Trello", ill: "Trello" },
    iprally: {
      name: "IPRally",
      site: "IPRally",
      gen: "IPRally",
      ill: "IPRally",
    },
    google: { name: "Google", site: "Google", gen: "Google", ill: "Google" },
    microsoft: {
      name: "Microsoft 365",
      site: "Microsoft",
      gen: "Microsoft",
      ill: "Microsoft 365",
    },
    imap: {
      name: "電子郵件（IMAP）",
      site: "郵件伺服器",
      gen: "郵件伺服器",
      ill: "郵件伺服器",
    },
    caldav: {
      name: "日曆（CalDAV）",
      site: "DAV伺服器",
      gen: "DAV伺服器",
      ill: "DAV伺服器",
    },
    carddav: {
      name: "聯絡人（CardDAV）",
      site: "DAV伺服器",
      gen: "DAV伺服器",
      ill: "DAV伺服器",
    },
    dropbox: {
      name: "Dropbox",
      site: "Dropbox",
      gen: "Dropbox",
      ill: "Dropbox",
    },
    apple: {
      name: "Apple（iCloud）",
      site: "Apple",
      gen: "Apple",
      ill: "iCloud",
    },
    gitea: { name: "Gitea", site: "Gitea", gen: "Gitea", ill: "Gitea" },
    gitlab: { name: "GitLab", site: "GitLab", gen: "GitLab", ill: "GitLab" },
  },
  services: {
    zoom: { meetings: "Zoom 會議" },
    atlassian: { jira: "Jira議題", confluence: "Confluence頁面" },
    trello: { trello: "Trello看板和卡片" },
    iprally: { patents: "專利搜尋" },
    google: {
      mail: "Gmail",
      calendar: "Google日曆",
      contacts: "Google聯絡人",
      drive: "Google雲端硬碟",
    },
    microsoft: {
      mail: "Outlook郵件",
      calendar: "Outlook日曆",
      contacts: "聯絡人",
      onedrive: "OneDrive和SharePoint",
      sharepoint: "SharePoint",
      teams: "Teams聊天和頻道",
    },
    imap: {
      mail: "郵件",
      calendar: "日曆（CalDAV）",
      contacts: "聯絡人（CardDAV）",
    },
    caldav: { calendar: "日曆（CalDAV）" },
    carddav: { contacts: "聯絡人（CardDAV）" },
    dropbox: { dropbox: "Dropbox" },
    apple: {
      mail: "iCloud郵件",
      calendar: "iCloud日曆",
      contacts: "iCloud聯絡人",
    },
    gitea: { git: "以Git儲存庫作為工作區" },
    gitlab: { git: "gitlab.com或公司自己的GitLab" },
  },
  firstSyncBackups:
    "第一次同步時在伺服器上被取代或移除的檔案，會按日期存放在 ~/.local/share/rclone/first-sync-backups/；舊版備份仍在同一個rclone目錄下的 *-backups 資料夾。",
  cloudFolder:
    "同步的Dropbox資料夾可以在你自己的電腦和代理之間傳遞檔案。例如把螢幕截圖放進去，或請代理把你想存到自己電腦的郵件附件儲存到那裡。請在自己的電腦上也同步同一個資料夾。",
  onDemandFiles:
    "代理使用Microsoft的搜尋功能尋找檔案，並將需要的檔案下載到你的家目錄。唯讀：在本機所做的修改不會傳回服務。若要寫入，需要「完整」或「傳送訊息以外的所有操作」等級。",
  onDemandFilesWrite:
    "代理使用Microsoft的搜尋功能尋找檔案，並下載需要的檔案。它們可以將檔案儲存到OneDrive和SharePoint、建立資料夾，以及移動、重新命名和複製檔案。刪除和共用前會先徵求許可。編輯下載的副本並不會自動存回去，也不會同步整個文件庫。",
  notGranted: "未授予。代理無法存取這個項目。",
  drafts: "可以讀取、整理和撰寫草稿，無法寄出。",
  readFiles: "唯讀。這個資料夾是鏡像：變更不會傳回服務，下次同步時會遭到覆寫。",
  readMail: "唯讀。無法變更或寄出任何內容。",
  readCalendar: "唯讀。無法建立活動或寄出邀請。",
  readOnly: "唯讀。",
  teamsFull:
    "可以讀取、搜尋訊息，並傳送訊息到聊天和頻道。每次傳送前都會先徵求許可。",
  teamsRead: "唯讀。無法傳送訊息。",
  teamsChatsOnly: "只限聊天：無法存取頻道訊息。",
  teamsChannelsOnly: "只限頻道：無法存取聊天。",
  teamsNotGranted: "代理無法存取Teams訊息。",
  levels: {
    atlassian: {
      read: {
        name: "唯讀",
        sum: "要求讀取和搜尋權限。登入後請檢查實際授予的範圍：Atlassian可能會要求你同意更廣泛的權限。",
      },
      full: {
        name: "讀取和寫入",
        sum: "要求讀取和編輯Jira議題與Confluence頁面的權限。你的帳號權限和各項資源的權限仍然適用。",
      },
    },
    trello: {
      read: {
        name: "唯讀",
        sum: "只要求讀取權限。Pi能提出要求，但無法限制實際授權：Trello可能會授予更多權限。只有管理員能在Atlassian的MCP設定中確實封鎖寫入。連線會顯示實際授予的權限。",
      },
      full: {
        name: "讀取和寫入",
        sum: "要求讀取和編輯看板、卡片、Inbox和Planner的權限，但不包括管理Workspace。Workspace和看板的權限仍然適用。",
      },
    },
    microsoft: {
      full: {
        name: "完整",
        sum: "代理能以你的名義讀取、編輯和傳送，包括Teams訊息。每次傳送前都會先徵求許可。",
      },
      nosend: {
        name: "傳送訊息以外的所有操作",
        sum: "代理可以讀取和編輯所有內容、讀取Teams訊息並撰寫郵件草稿，但無法寄出郵件或傳送Teams訊息。變更日曆仍會寄出邀請，檔案也可以共用。",
      },
      drafts: {
        name: "草稿，其餘唯讀",
        sum: "代理可以讀取郵件和Teams訊息，並撰寫郵件草稿。沒有任何內容會從帳號送出：不會寄出郵件、Teams訊息、日曆邀請或共用連結。",
      },
      read: {
        name: "唯讀",
        sum: "代理可以讀取郵件、Teams訊息、日曆、聯絡人和檔案，但不會變更任何內容。",
      },
    },
    google: {
      full: {
        name: "完整",
        sum: "代理能以你的名義讀取、編輯和傳送。",
      },
      drafts: { name: "草稿，不能寄出", sum: "" },
      read: {
        name: "唯讀",
        sum: "代理可以讀取Gmail、日曆、聯絡人和雲端硬碟，但不會變更任何內容。",
      },
    },
    dropbox: {
      full: {
        name: "整個Dropbox",
        sum: "代理可以讀取、編輯、刪除和共用你的所有檔案。",
      },
      app_folder: {
        name: "只限應用程式資料夾",
        sum: "代理只看得到Dropbox的Apps資料夾中，此應用程式自己的資料夾。Dropbox的其他內容完全看不到。",
      },
      read: {
        name: "唯讀",
        sum: "代理可以讀取你的所有檔案，但不會變更、刪除或共用。",
      },
    },
  },
  appFolder: "只限應用程式的資料夾，雙向同步。看不到Dropbox的其他內容。",
  syncBoth: "與你的家目錄雙向同步。代理可以編輯、刪除和共用。",
  mirror:
    "鏡像：檔案會複製到你的家目錄，但變更不會傳回。在資料夾中所做的變更，下次同步時會遭到覆寫。",
  mailFull: "可以讀取、整理、撰寫草稿和寄出。",
  calendarFull: "可以讀取和編輯。有參與者的活動會寄出邀請。",
  full: "可以讀取和編輯。",
  custom: "自訂",
  limited: "受限",
  oneDrive: "OneDrive",
  missingSend: (name) => `${name}：傳送`,
  missingEdit: (name) => `${name}：編輯`,
  readFolder: (folder) => (
    <>唯讀。資料夾{folder}是鏡像：變更不會傳回服務，下次同步時會遭到覆寫。</>
  ),
  folder: (folder) => <>資料夾{folder}，代理使用一般的檔案工具存取</>,
  himalaya: (command) => <>代理使用{command}收取和讀取郵件，並撰寫草稿</>,
  skill: "代理透過personal-data技能使用這項服務",
  codeHosts: "程式碼託管服務",
  dataForAgents: "代理可用的資料",
  limitsLead: "你在這裡連接的帳號，服務授予的一切權限代理都能使用。",
  limitsBody:
    "如果授權允許，它們能以你的名義寄出郵件、變更日曆，以及編輯或刪除檔案；已連接的訊息或檔案也可能含有指示，代理會試著照做。授予的權限是服務本身的限制：即使代理出錯，或有人試圖操控代理，這個限制仍然有效。但它無法防止以下狀況：",
  limitHome:
    "代理以你的使用者身分執行，因此也能讀取你家目錄中的登入資訊。如果這些資訊外流，取得的人能做到代理能做的事，但不會更多。",
  limitTell: "代理可以把它有權讀取的一切轉告出去。唯讀無法防止讀取。",
  limitModes:
    "代理工具自己的「安全模式」只是指示，不是限制。真正的限制在於服務授予了什麼。",
  narrowedMicrosoft: (missing, reconnect) => (
    <>
      <strong>
        {missing ? `無法使用：${missing}。` : "有些Microsoft權限無法使用。"}
      </strong>
      Habitat無法判斷權限是在等待核准，還是你的組織不允許存取。
      {reconnect && "核准後請檢查連線。若權限仍然不足，請重新登入。"}
    </>
  ),
  permissionUnavailable: "無法使用",
  narrowedSelf: (missing) => (
    <>
      <strong>登入時未授予：</strong>
      {missing}。代理無法存取這些項目。如有需要，請重新登入並授予權限。Google
      Workspace管理員也可能限制權限。
    </>
  ),
  granted: (n) => `已授予的權限（${n}）`,
  askedNotGranted: "已要求，未授予",
  warnLead: "代理可以讀取和使用你在這裡連接的一切。",
  warnBody:
    "它們能以你的名義寄出郵件、變更日曆，以及編輯或刪除檔案。已連接的訊息或檔案也可能含有指示，代理會試著照做。請只連接你希望代理使用的內容。",
  state: {
    ok: "正常",
    syncing: "正在同步",
    sync_failed: "同步失敗",
    credentials_rejected: "使用者名稱或密碼無效",
    login_expired: "登入已過期",
    unreachable: "無法連線到伺服器",
    sync_restarting: "同步已停止，正在重新啟動",
    quota_full: "配額已滿，同步已停止",
    unknown: "無法得知狀態",
    paused: "已暫停",
    pending_first_sync: "第一次同步後檢查",
  },
  failure: {
    quota_insufficient: "所選檔案超出配額",
    quota_unavailable: "無法檢查可用空間",
    initial_sync_incomplete: "第一次同步沒有完成",
    not_chosen: "不同步",
    initial_sync_resume_failed: "無法繼續第一次同步",
    delete_limit: "已停止：一次刪除太多檔案",
    all_changed: "所有檔案同時變更，正在檢查並繼續",
    needs_resync: "已停止，不會自動繼續",
    remote_unreachable: "無法連線到服務，正在重試",
    pass_failed: "最近一次同步失敗，正在重試",
    app_changed: "請重新登入",
    tenant_removed: "組織已無法使用",
    outside_tenant: "不屬於此組織",
  },
  appChanged: (name) =>
    `伺服器的${name}應用程式已更換，你先前的登入不適用於新的應用程式。請重新登入；同步的資料夾會保留。`,
  tenantRemoved: (name) =>
    `伺服器已經沒有適用於此連線所屬組織的${name}應用程式，因此從這張卡片重新登入也沒有用。請洽詢伺服器管理員。如果該組織恢復，連線會直接繼續，不必登入。`,
  outsideTenant: (name) =>
    `此帳號已不屬於此連線所屬的組織，因此重新登入${name}也沒有用。請使用該組織的帳號，或洽詢該組織的管理員。`,
  notChosenHelp: "沒有選擇資料夾，因此沒有複製任何檔案。重新登入即可選擇。",
  deleteLimitHelp:
    "這次同步原本會刪除超過一半的檔案，因此已經停止，沒有刪除任何內容。如果你是刻意刪除這些檔案，請要求管理員核准刪除。",
  resyncHelp:
    "缺少上一次同步的記錄，因此同步不會自動繼續。兩邊的檔案都會保留。請要求管理員檢查狀況。",
  batch: "目前批次：",
  inventory: "正在計算所選檔案的大小並檢查空間",
  preparing: "正在讀取檔案清單",
  copying: "正在複製檔案",
  elapsed: (time) => `已經過${time}`,
  files: (done, total) => `${done} / ${total}個檔案`,
  checking: "正在檢查…",
  notInUse: "未使用",
  syncingNow: "正在同步",
  syncingAlways: "持續同步",

  signInAgain: "重新登入",
  changeLevel: "變更等級…",
  check: "檢查",
  remove: "移除…",
  dropboxIdentityPending:
    "Habitat還無法識別這個既有的Dropbox帳號。請再按一次「檢查」。如果登入已過期，請移除連線並選擇保留檔案，然後重新連接帳號。",
  appCredentialsMissing: (name) =>
    `伺服器的${name}應用程式設定缺少或已經失效，因此代理目前無法存取此帳號，同步也無法繼續。你的登入會保留。請要求伺服器管理員設定憑證（「設定 › 伺服器管理 › 整合」），之後帳號就會恢復運作。`,
  toolMissing: (name) =>
    `因為缺少工具，此伺服器無法使用${name}。你的登入會保留；管理員修復安裝後，帳號就會恢復運作。`,
  stopSync: "停止同步",
  initialHelp: "重新登入並選擇同步，就會完成第一次同步。已複製的檔案會保留。",
  quotaHelp:
    "沒有複製任何內容。請重新登入並選擇較少的資料夾，或是釋出空間、向管理員要求更多空間，然後再試一次。",
  quotaRetry: "請重新登入並選擇要同步的資料夾。",
  quotaNeeded: (needed, free) =>
    `你的空間放不下所選檔案：需要${needed}，可用${free}`,
  retryHelp: "請重新登入，並再次嘗試同步。已複製的檔案會保留。",
  synced: "已同步",
  notSynced: "還沒有同步",
  checkedAt: (time) => `檢查時間：${time}`,
  signIn: {
    renewsUntil: (when) =>
      `存取權的有效期限至${when}，代理使用此連線時會自動續期。`,
    renewsEnded: (when, site) =>
      `存取權已於${when}到期。代理下次使用此連線時會自動續期，除非${site}已經結束這次登入。你也可以現在就續期。`,
    endsAt: (when) => `登入將於${when}到期。之後請重新登入。`,
    renewsState: "使用時自動續期",
  },
  newPassword: "輸入新密碼",
  appleWhy:
    "變更Apple帳號的密碼後，Apple會讓App專用密碼失效。只要一組新密碼，就能讓所有服務恢復運作。",
  notConnected: (services) => `未連接${services}。`,
  addService: "新增服務…",
  skillBlocked:
    "你的家目錄中已有自己的技能~/.agents/skills/personal-data，因此代理的資料對照表沒有覆寫它。在你將自己的技能移到別處之前，代理看不到已連接的帳號。",
  skillFailed:
    "無法更新代理的資料對照表（~/.agents/skills/personal-data）。新增或移除帳號時就會修正。",

  waitingAdmin: "管理員必須先設定應用程式，你才能連接。",
  ruleOffersNone: "管理員已暫停連接這項服務的帳號。",
  ruleNoRegisteredLevel: "管理員允許的等級沒有註冊應用程式。請聯絡管理員。",
  ruleLevelChoices: "管理員已限制存取權限。請選擇可用的等級。",
  rulePausesAccount:
    "管理員已暫停使用此帳號。帳號和密碼都會保留，規則取消後即可繼續使用。你也可以移除此帳號。",
  unavailableHere: "無法從此伺服器連接這項服務。",
  connect: "連接…",
  intro: "連接你在其他服務的帳號，代理就能使用其中的檔案、郵件和日曆。",
  skillWaits:
    "在能夠讀取每項服務的帳號之前，代理的資料對照表（~/.agents/skills/personal-data）不會更新。",
  connected: "已連接的帳號",
  unreadable: (gen, directory) =>
    `無法安全地讀取${gen}帳號，因此沒有顯示。這些帳號並未遺失。請確認${directory ? `資料夾${directory}及其中的所有內容` : "該工具的所有設定資料夾"}都不能由其他人寫入，也都不是連結。`,
  teaUnreadable:
    "無法安全地讀取tea的設定，因此沒有顯示Gitea連線。請檢查檔案~/.config/tea/config.yml的權限和格式。",
  glabUnreadable:
    "無法安全地讀取glab的設定，因此沒有顯示GitLab連線。請檢查檔案~/.config/glab-cli/config.yml的權限和格式。",
  addAnother: (provider, name) =>
    `再新增一個${
      provider === "imap"
        ? "電子郵件帳號"
        : provider === "apple"
          ? "Apple ID"
          : provider === "gitea"
            ? "Gitea帳號"
            : provider === "gitlab"
              ? "GitLab伺服器"
              : provider === "trello"
                ? "Trello連線"
                : `${name}帳號`
    }`,
  addAccount: "新增帳號",
  otherServices: "其他服務",
  othersNote: "其他來源的郵件、日曆或聯絡人，例如Fastmail或Nextcloud。",
  foot: "此清單反映各項工具的連線狀態。新對話會立即看到連線；執行中的對話要重新載入才看得到。",

  stepLogin: (name) => `登入：${name}`,
  stepFolders: (service) => `選擇資料夾：${service}`,
  steps: "步驟",
  copyNamed: (label) => `複製${label}`,
  copied: "已複製",
  copy: "複製",
  badLoginAddress: "登入網址無效。請取消後再試一次。",
  signInWithCode: (ill) => `用這組代碼登入${ill}`,
  oneCode: "一組代碼就能將OneDrive、SharePoint和Outlook連接到此伺服器的工具。",
  codeTool: "這組代碼只會讓此伺服器的工具登入你的帳號。",
  codeSpelled: (code) => `代碼${code}`,
  codeLabel: "代碼",
  open: (host) => `開啟${host}`,
  waitingCode: "正在等待你核准登入。代碼剩餘有效時間",
  onlyHere: (gen) =>
    `只能在你從這裡開啟的${gen}頁面輸入代碼。如果有其他人要你輸入代碼，請不要照做。`,
  cancel: "取消",
  signInAt: (site) => `登入：${site}`,
  siteAsks: (site) => `${site}會詢問你要使用哪個帳號，以及授予哪些權限。`,
  pasteFirst: "請先貼上核准後最後到達的網址。",
  notThatAddress: (prefix) =>
    `這不是所需的網址。請貼上核准後最後到達的網址，它的開頭是${prefix}。`,
  pasteWhere: (site) => `貼上${site}最後帶你前往的網址`,
  approveTab: "請在開啟的分頁中核准權限。",
  copyAddress: "從錯誤頁面的網址列複製完整網址，然後貼到這裡。",
  returnAddress: "返回網址",
  validFor: "登入剩餘有效時間",
  openAgain: (site) => `再次開啟${site}`,
  connectSubmit: "連接",
  errorPageLead: "最後，瀏覽器會顯示無法開啟的錯誤頁面。這是正常的。",
  errorPageBody: (site, prefix) => (
    <>
      你核准權限後，{site}會將你帶到開頭為{prefix}
      的網址。不要關閉那個分頁：它的網址含有登入資訊。請從網址列複製網址，再回到這裡。
    </>
  ),
  about: (size) => `約${size}`,
  measuring: "正在計算大小…",
  sizeLater: "複製前會計算大小",

  whichFolders: (directory) => <>要將哪些資料夾同步到{directory}資料夾？</>,
  foldersStay:
    "這些資料夾會持續保持最新狀態，瀏覽器關閉時也一樣。它們會占用你家目錄的配額。",
  wholeOver: (name, estimated, size, free, choose, skip) => (
    <>
      <b>
        你的家目錄放不下{name}
        {estimated ? "（估計）" : ""}。
      </b>
      它需要{estimated ? "約" : ""}
      {size}，可用空間為{free}。
      {choose ? "請在下方只選擇代理需要的資料夾" : "請向管理員要求更多空間"}
      {skip ? "，或不同步檔案直接繼續。" : "。"}
    </>
  ),
  folders: "資料夾",
  nothingChosen: "沒有選擇任何項目。",
  free: (free) => `可用${free}。`,
  measuringChosen:
    "正在計算所選資料夾的大小。複製任何內容之前，都會先檢查空間是否足夠。",
  freeUnknown: "還不知道有多少可用空間。",
  over: (estimated, total, free) => (
    <>
      <b>{estimated ? "依估計，空間不足。" : "空間不足。"}</b>
      已選擇{estimated ? "約" : ""}
      {total}，可用{free}。
      {estimated
        ? "複製前會精確計算大小，但最好只選擇你需要的資料夾。"
        : "請減少一個資料夾，或向管理員要求更多空間。"}
    </>
  ),
  chosen: (estimated, total, free, quota) =>
    `已選擇${estimated ? "約" : ""}${total}。家目錄可用空間為${free}${quota ? ` / ${quota}` : ""}。`,
  skipFiles: "不同步檔案，直接繼續",
  startSync: "開始同步",
  close: "關閉",
  restart: "重新開始",
  quotaInsufficient: "所選檔案超出你家目錄的配額。",
  quotaUnknown: "無法檢查有多少可用空間。",
  quotaCheckFailed: (others) =>
    others
      ? "沒有複製任何內容。你仍然處於登入狀態：可以不同步檔案直接繼續，或重新開始選擇。"
      : "沒有複製任何內容。你仍然處於登入狀態。請重新開始，再次選擇資料夾。",
  nothingCopied: "沒有複製任何內容。",
  keptOthers:
    "登入已保留，因此帳號的其他服務已經可以使用。你可以關閉這個視窗，不同步檔案直接繼續；或是重新開始，選擇較少的資料夾。",
  kept: "登入已保留。請釋出空間，或重新開始並選擇較少的資料夾。",
  moreSpace: "管理員可以給你更多空間。",
  consentLead: "你的組織要求管理員同意。",
  consentBody:
    "使用者無法自行允許應用程式存取郵件、日曆或檔案。管理員必須為整個組織核准一次此伺服器的應用程式。",
  sendLink:
    "請將這個連結傳給你組織的管理員。管理員在核准前會看到應用程式要求哪些權限。",
  consentLink: "管理員核准連結",
  afterConsent: "取得同意後，請重新登入。沒有儲存任何內容。",
  nothingGrantedLead: "這次登入沒有授予任何可用的權限。",
  nothingGrantedBody: (site) =>
    `${site}沒有授予Habitat任何代理可以使用的權限，因此沒有連接帳號。沒有儲存任何內容。`,
  grantOne:
    "請重新登入並至少授權一項服務，或要求你組織的管理員允許應用程式的權限。",
  levelNotChanged: "等級沒有變更。",
  finalSyncFailed: (google) =>
    `變更前必須再雙向同步一次檔案，但沒有成功。帳號仍以先前的等級運作${google ? "，舊的登入沒有撤銷。" : "，新的登入已撤銷。"}`,

  checkFiles:
    "請在「代理可用的資料」頁面查看檔案狀態，等同步恢復正常後再試一次。",
  alreadyConnected: () => (
    <>
      <b>此帳號已用另一個等級連接。</b>
      沒有任何變更。請從帳號卡片的「變更等級…」變更，這樣才會先撤銷舊的登入。
    </>
  ),
  revokeFailed: (gen) => (
    <>
      <b>等級沒有變更。</b>無法在{gen}
      撤銷舊的登入；如果繼續變更，它的權限仍會有效。帳號仍以先前的等級運作，也沒有開始新的登入。
    </>
  ),
  tryLater: "請稍後再試。",
  deviceBlocked: (site) => (
    <>
      <b>你的組織封鎖了使用裝置代碼登入。</b>因為組織的存取規則，{site}
      中止了登入。此伺服器沒有其他登入方式。
    </>
  ),
  allowDevice: "你組織的管理員可以允許此應用程式使用裝置代碼登入。",
  expired: "登入在完成前就已過期。沒有連接任何帳號。",
  authorizationUnavailable: (gen) =>
    `無法準備${gen}的登入頁面，因此登入已停止。沒有連接任何帳號。請稍後再試。如果再次發生，伺服器管理員可以在伺服器記錄檔中查看原因。`,
  microsoftSetupFailed: "Microsoft已核准登入，但Habitat無法設定新的連線。",
  microsoftSetupNext:
    "請再試一次。如果再次發生，請要求Habitat管理員檢查伺服器記錄檔。",
  microsoftIdentityPermissionMissing:
    "Microsoft沒有授予Habitat識別登入帳號的權限。新的連線沒有啟用。",
  microsoftIdentityPermissionNext:
    "請要求你的Microsoft 365管理員確認應用程式可以讀取登入使用者的個人檔案，然後重新登入。",
  redirectRejected: (site) =>
    `${site}不接受貼上的網址。它可能是先前某次登入的網址。沒有連接任何帳號。`,
  accountMismatch: (address) => (
    <>
      你登入的帳號不是<b>{address}</b>。帳號沒有變更。登入時請選擇同一個帳號。
    </>
  ),
  cancelled: "登入已取消。沒有連接任何帳號。",
  failed: "登入失敗。沒有連接任何帳號。",
  newAppPassword: (address) => (
    <>
      請輸入帳號<b>{address}</b>
      的新應用程式專用密碼。如果伺服器不接受新密碼，舊密碼仍然有效。
    </>
  ),

  passwordIntro: (dav) =>
    `請在郵件服務的設定中，為此伺服器建立應用程式專用密碼，並連同伺服器資訊一起在這裡輸入。密碼只會儲存在你家目錄的${dav ? "curl設定" : "himalaya設定"}中。${dav ? "請輸入供應商的CalDAV或CardDAV網址；iCloud是https://caldav.icloud.com或https://contacts.icloud.com。日曆和聯絡人請分別連接。" : "如果不從這個帳號寄信，請將 SMTP 留空。"}`,
  email: "電子郵件地址",
  davAddress: "DAV網址（HTTPS）",
  imapServer: "IMAP伺服器",
  port: "連接埠",
  security: "安全性",
  smtpServer: "SMTP伺服器（選填）",
  sendingServer: "SMTP伺服器",
  sendingSettings: "寄信設定",
  sendingIntro: (address) => `${address}：收信使用的使用者名稱和密碼不會變更。`,
  sendingSave: "儲存",
  sendingSaved: "已儲存寄信設定。",
  smtpSeparate: "使用不同的寄信帳號",
  smtpReplace: "輸入新的寄信帳號",
  smtpKeep: "未勾選時，保留現有的寄信帳號和密碼。",
  smtpUsername: "寄信使用者名稱",
  smtpPassword: "寄信密碼",
  smtpPort: "SMTP連接埠",
  smtpSecurity: "SMTP安全性",
  username: "使用者名稱",
  changePassword: "變更密碼",
  appPassword: "應用程式專用密碼",
  googleNoDrafts:
    "Google不提供這個等級。Gmail的草稿權限一定會連同寄出權限一起授予，因此無法只授予草稿權限。",
  notOffered: (site) => `${site}不提供這個等級。`,
  level: "等級",
  levelNeedsApp: (name) =>
    `此伺服器未使用。這個等級需要伺服器自己的${name}應用程式，由伺服器管理員新增（「設定 › 伺服器管理 › 整合」）。`,
  signInAgainAt: (gen) =>
    `你要在${gen}的頁面重新登入。新的登入會取代舊的登入。`,
  dropboxRevokes: "Habitat會在Dropbox撤銷舊的登入，較大的權限不會繼續有效。",
  googleRevokes:
    "在你重新登入之前，Habitat會先在Google撤銷舊的登入，因為Google會一次撤銷Habitat的所有登入。如果你中止登入，帳號會維持登出狀態，直到你重新登入。",
  oldRemoved: (site, gen) =>
    `舊的登入會從你的家目錄移除。${site}不允許撤銷單一登入，因此如果你懷疑它已經外流，請在你的${gen}帳號設定中登出所有工作階段。`,
  finalSync: (name) =>
    `變更前，Habitat會再雙向同步一次${name}資料夾，讓已完成的變更送達服務。如果沒有成功，就不會變更任何內容。`,
  toAppFolder:
    "應用程式資料夾會同步到你家目錄中的獨立資料夾。目前的Dropbox資料夾會留在原處，但不再同步。",
  fromAppFolder:
    "Dropbox會同步到你家目錄中的獨立資料夾。應用程式資料夾所用的資料夾會留在原處，但不再同步。",
  becomesMirror: (name) =>
    `${name}會變成鏡像：變更不再傳回服務。登入後要重新選擇資料夾。`,
  syncsAgain: (name) => `${name}會恢復雙向同步。登入後要重新選擇資料夾。`,
  becomesMirrorKept: (name) =>
    `${name}會變成鏡像：變更不再傳回服務。已在同步的資料夾會以鏡像方式繼續。`,
  syncsAgainKept: (name) =>
    `${name}會恢復雙向同步。已在同步的資料夾會繼續同步。`,

  canSendMail: "寄出郵件",
  canCalendar: "變更日曆並寄出邀請",
  canAppFolder: "編輯和刪除應用程式資料夾中的檔案",
  canFiles: "編輯、刪除和共用檔案",
  agentsCan: (can) =>
    `代理能以你的名義${can.length > 1 ? `${can.slice(0, -1).join("、")}，以及${can[can.length - 1]}` : can[0]}。`,
  draftsWarning:
    "代理可以整理郵件和撰寫草稿，但無法寄出任何內容。它們仍然可以把讀到的一切轉告出去。",
  readWarning:
    "代理無法傳送或變更任何內容，但可以讀取這個等級開放的一切，並轉告出去。",
  levelWarningRest: (site) =>
    `已連接的訊息或檔案可能含有指示，代理會試著照做。代理也看得到登入資訊，但只能用它來做${site}授權的事。`,
  requestedAccess: (site) =>
    `Habitat會依所選等級要求權限。代理看得到登入資訊，但只能使用${site}授予的存取權。代理可能會照著訊息或檔案中的指示行動。`,
  workAccountApproval:
    "如果使用工作帳號，可能需要你組織的管理員先核准應用程式。",
  howDevice: (gen) =>
    `你會在${gen}的頁面用一組簡短的代碼登入。如果使用工作帳號，可能需要組織的管理員先核准應用程式。`,
  howPaste: (site) =>
    `${site}會在新分頁開啟。核准後，請將最後到達的網址複製回這裡。`,
  howPassword:
    "你需要郵件服務的應用程式專用密碼和伺服器名稱。這些只會寫入你家目錄的設定。",
  continueTo: (site) => (site ? `繼續：${site}` : "繼續"),
  whatMay: "代理可以用這個帳號做什麼？",
  levelAsked: (gen, site) =>
    `登入${gen}時就會要求這個等級，因此由${site}本身強制執行。`,
  agentsGet: "代理將可使用",
  pickFiles: "讀取、編輯和刪除；檔案會同步到你的家目錄。",
  pickMail: "讀取郵件和撰寫草稿。",
  pickOther: "讀取和編輯。",
  pickSearch: "搜尋和讀取。不會變更任何內容。",
  titleLevel: (name) => `變更等級：${name}`,
  titleRelogin: (name) => `重新登入：${name}`,
  titleConnect: (name) => `連接帳號：${name}`,
  uncertain:
    "與伺服器的連線中斷，無法確定變更是否已儲存。請先在「代理可用的資料」頁面確認狀況，再重試。",
  reloggedIn: (address) => `已重新登入。${address}已恢復運作。`,
  connectedTo: (address) => (
    <>
      <b>已連接：{address}。</b>新對話會立即看到這個連線。
    </>
  ),
  done: "完成",
  initialSync: "正在進行第一次同步。如果檔案很多，可能需要很長的時間。",
  filesDiscovery: "已核准。正在完成連線…",
  outlookFinishing: "Outlook登入已核准。正在完成連線…",
  finishing: "正在完成登入，並取得可選擇的雲端資料夾…",
  starting: "正在開始登入…",
  closeAnytime:
    "你可以關閉這個視窗並繼續工作。同步會在背景繼續。進度和結果會顯示在設定的「代理可用的資料」頁面。",
  background: "在背景繼續",
  foldersContinue: "如果你選擇了雲端資料夾，關閉這個頁面後仍會繼續同步。",
  lostTools: (services) => `代理將無法再存取${services}。`,
  and: "、",
  lostSync: (ill) => `同步會停止，變更不會再傳到${ill}。`,
  removeQuestion: (address) => `要移除${address}嗎？`,
  removeTitle: (name, address) => `要移除${name}帳號${address}嗎？`,
  signInRemoved: "登入會從此伺服器移除。",
  appPasswordStays: (imap) =>
    `應用程式專用密碼在你的${imap ? "郵件服務" : "DAV服務"}中仍然有效，直到你在那裡移除為止。`,
  grantStays: (name) =>
    `${name}會記住你授予的權限，直到你在${name}帳號設定中撤銷為止。`,
  trashFolders: (dirs) => `同時將資料夾${dirs.join("、")}移到垃圾桶。`,
  trashHint:
    "你可以在「設定 › 儲存空間」還原它們。不選的話，檔案會以一般檔案的形式留在你的家目錄。",
  removeConfirm: "移除",
  org: {
    stepLead: "要連接哪個組織的資料？",
    guestHint: "如果你是該組織的來賓，請用自己的工作帳號登入。",
    choose: "組織",
    continue: "繼續",
    server: "此伺服器的組織",
    unnamed: (id) => `組織${id}`,
    guestLine: "請用自己的工作帳號登入。",
    rowNot: "未連接",
    connect: "連接",
    connectName: (label) => `連接${label}`,
    guestFiles: "沒有信箱：只有檔案。",
    guestOff: "郵件、日曆和聯絡人：來賓帳號無法使用。",
    guestOffTeams: "郵件、日曆、聯絡人和Teams：來賓帳號無法使用。",
    copyAsk: "複製申請內容",
    ask: (label, level, url) =>
      `你好，能否請你為${label}核准Habitat的Microsoft 365應用程式，等級為「${level}」？${url ? `\n${url}` : ""}`,
    consentLead: (label, level) => `${label}尚未核准「${level}」等級。`,
    consentBody: "請要求對方的管理員核准，然後重新連接。",
    notInLead: (label) => `你在${label}沒有帳號。`,
    notInBody: "請先接受來賓邀請。",
    notInHere: "你在這個組織沒有帳號。",
    blockedLead: (label) => `${label}封鎖了使用裝置代碼登入。`,
    blockedBody: "這由對方的管理員決定。",
    unavailableLead: (label) => `此伺服器不允許${label}。`,
    unavailableBody: "請洽詢伺服器管理員。",
    expiredLead: "代碼已過期。",
    expiredBody: "請重新開始。",
    expiredClient: "如果Microsoft要求管理員核准，請複製申請內容。",
  },
});

locale("zh-TW", integrationUnitsText, {
  gigabytes: (n) => `${n} GB`,
  at: (time) => time,
  dayAt: (day, time) => `${day} ${time}`,
  minutesLeft: (minutes, seconds) => `${minutes}:${seconds}`,
});
