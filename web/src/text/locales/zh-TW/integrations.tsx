import { locale } from "../../../i18n";
import { integrationsText, integrationUnitsText } from "../../integrations";

locale("zh-TW", integrationsText, {
  providers: {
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
    atlassian: { jira: "Jira任務", confluence: "Confluence頁面" },
    trello: { trello: "Trello看板和卡片" },
    iprally: { patents: "專利搜尋" },
    google: {
      mail: "Gmail",
      calendar: "Google日曆",
      contacts: "Google通訊錄",
      drive: "Google Drive",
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
      contacts: "iCloud通訊錄",
    },
    gitea: { git: "將Git程式碼儲存庫用作工作區" },
    gitlab: { git: "gitlab.com或公司自有的GitLab" },
  },
  cloudFolder:
    "同步的Dropbox資料夾可以在你自己的電腦和代理之間傳遞檔案。例如，你可以在其中共享截圖，或讓代理把你想存到自己電腦上的郵件附件儲存到那裡。請在自己的電腦上也同步同一個資料夾。",
  onDemandFiles:
    "代理通過Microsoft的搜尋功能查詢檔案，並將需要的檔案獲取到你的家目錄中。唯讀：本地修改不會傳回該服務。寫入需要「完全」或「除傳送訊息外的全部操作」級別。",
  onDemandFilesWrite:
    "代理通過Microsoft的搜尋功能查詢檔案，並獲取需要的檔案。它們可以將檔案儲存到OneDrive和SharePoint、建立資料夾，以及移動、重新命名和複製檔案。刪除和共享前會先請求許可。編輯獲取的副本並不會自動將其儲存回去，也不會同步整個文件庫。如果管理員添加了權限，請重新登入此連線，讓代理可以使用這些權限。",
  notGranted: "未授予。代理無法存取此項。",
  drafts: "可以讀取、整理和撰寫草稿。無法傳送。",
  readFiles: "唯讀。此資料夾是映象：變更不會傳回該服務，下次同步時會被覆蓋。",
  readMail: "唯讀。無法變更或傳送任何內容。",
  readCalendar: "唯讀。無法建立日程或傳送邀請。",
  readOnly: "唯讀。",
  teamsFull:
    "可以讀取、搜尋訊息，並向聊天和頻道傳送訊息。每次傳送前都會先請求許可。",
  teamsRead: "唯讀。無法傳送訊息。",
  teamsChatsOnly: "僅限聊天：頻道訊息權限未獲核准。",
  teamsChannelsOnly: "僅限頻道：聊天權限未獲核准。",
  teamsNotGranted:
    "未獲核准。組織的管理員必須先核准Teams訊息權限，代理才能存取這些訊息。",
  levels: {
    atlassian: {
      read: {
        name: "唯讀",
        sum: "請求讀取和搜尋權限。登入後請檢查實際授予的權限範圍：Atlassian可能會要求你同意更廣泛的權限。",
      },
      full: {
        name: "讀取和寫入",
        sum: "請求讀取和編輯Jira任務與Confluence頁面的權限。你的帳號權限和資源權限仍然適用。",
      },
    },
    trello: {
      read: {
        name: "唯讀",
        sum: "僅請求讀取權限。Pi只能提出請求，無法限制授權範圍：Trello可能會授予更多權限。只有管理員才能在Atlassian的MCP設定中可靠地阻止寫入。連線會顯示實際授予的權限。",
      },
      full: {
        name: "讀取和寫入",
        sum: "請求讀取和編輯看板、卡片、Inbox和Planner的權限，但不包括管理Workspace的權限。Workspace和看板的權限仍然適用。",
      },
    },
    microsoft: {
      full: {
        name: "完全",
        sum: "代理可以用你的名義讀取、編輯和傳送內容，包括Teams訊息。每次傳送前都會先請求許可。",
      },
      nosend: {
        name: "除傳送訊息外的全部操作",
        sum: "代理可以讀取和編輯所有內容、讀取Teams訊息並撰寫郵件草稿，但無法傳送郵件或Teams訊息。變更日曆時仍會傳送邀請，也可以共享檔案。",
      },
      drafts: {
        name: "可寫草稿，其餘唯讀",
        sum: "代理可以讀取郵件和Teams訊息，並撰寫郵件草稿。不會從帳號向外傳送任何內容：包括郵件、Teams訊息、日曆邀請和共享連結。",
      },
      read: {
        name: "唯讀",
        sum: "代理可以讀取郵件、Teams訊息、日曆、聯絡人和檔案，但不會變更任何內容。",
      },
    },
    google: {
      full: {
        name: "完全",
        sum: "代理可以用你的名義讀取、編輯和傳送內容。",
      },
      drafts: { name: "可寫草稿，不可傳送", sum: "" },
      read: {
        name: "唯讀",
        sum: "代理可以讀取Gmail、日曆、聯絡人和Drive，但不會變更任何內容。",
      },
    },
    dropbox: {
      full: {
        name: "整個Dropbox",
        sum: "代理可以讀取、編輯、刪除和共享你的所有檔案。",
      },
      app_folder: {
        name: "僅應用資料夾",
        sum: "代理只能看到Dropbox的Apps資料夾中該應用自己的資料夾，完全看不到你Dropbox中的其他內容。",
      },
      read: {
        name: "唯讀",
        sum: "代理可以讀取你的所有檔案，但不會變更、刪除或共享它們。",
      },
    },
  },
  appFolder: "僅限該應用的資料夾，雙向同步。Dropbox中的其他內容不可見。",
  syncBoth: "與你的家目錄雙向同步。代理可以編輯、刪除和共享。",
  mirror:
    "映象：檔案會複製到你的家目錄，但變更不會傳回。在該資料夾中所做的變更會在下一回合同步時被覆蓋。",
  mailFull: "可以讀取、整理、撰寫草稿和傳送。",
  calendarFull: "可以讀取和編輯。包含參與者的日程會傳送邀請。",
  full: "可以讀取和編輯。",
  custom: "自定義",
  without: (level, services) => `${level}，不包括：${services}`,
  missingSend: (name) => `${name}：傳送`,
  missingEdit: (name) => `${name}：編輯`,
  readFolder: (folder) => (
    <>唯讀。資料夾{folder}是映象：變更不會傳回該服務，下次同步時會被覆蓋。</>
  ),
  folder: (folder) => <>資料夾{folder}，代理可以使用普通檔案工具存取</>,
  himalaya: (command) => <>代理使用{command}獲取和讀取郵件，並撰寫草稿</>,
  skill: "代理通過personal-data技能使用此項",
  codeHosts: "程式碼託管服務",
  dataForAgents: "供代理使用的資料",
  limitsLead: "對於你在此處連線的帳號，代理可以使用服務授予的一切權限。",
  limitsBody:
    "如果授權允許，它們可以用你的名義傳送郵件、變更日曆，以及編輯或刪除檔案；而且，已連線的訊息或檔案中可能包含代理會嘗試遵循的指令。授予的權限是服務自身設定的邊界：即使代理出錯，或有人試圖操縱它，這一邊界仍然有效。但它無法防止以下情況：",
  limitHome:
    "代理以你的使用者身分執行，因此也可以讀取你家目錄中的登入資訊。如果這些資訊流落到別處，他人可以用它做到代理能做的事，但不會更多。",
  limitTell: "代理可以把它有權讀取的一切內容轉告他人。唯讀並不能阻止讀取。",
  limitModes:
    "代理工具自帶的「安全模式」只是指令，並非邊界。真正的邊界是服務授予的權限。",
  narrowedOrg: (missing) => (
    <>
      <strong>你的組織限制了Habitat的權限。</strong>
      缺少：{missing}
      。連線會以已授予的權限工作。如需變更限制，請在組織的Microsoft
      Entra管理中操作，而不是在此處。
    </>
  ),
  narrowedSelf: (missing) => (
    <>
      <strong>登入時未授予：</strong>
      {missing}。代理無法存取這些內容。如有需要，請重新登入並授予權限。Google
      Workspace管理員也可以限制權限。
    </>
  ),
  granted: (n) => `已授予的權限（${n}）`,
  askedNotGranted: "已請求，未授予",
  warnLead: "代理可以讀取和使用你在此處連線的一切內容。",
  warnBody:
    "它們可以用你的名義傳送郵件、變更日曆，以及編輯或刪除檔案。已連線的訊息或檔案中也可能包含代理會嘗試遵循的指令。請僅連線你希望代理使用的內容。",
  state: {
    ok: "正常",
    syncing: "正在同步",
    sync_failed: "同步失敗",
    credentials_rejected: "使用者名稱或密碼無效",
    login_expired: "登入已過期",
    unreachable: "無法連線到伺服器",
    sync_restarting: "同步已停止，正在重新啟動",
    quota_full: "配額已滿，同步已停止",
    unknown: "無法獲取狀態",
    pending_first_sync: "首次同步後檢查",
  },
  failure: {
    quota_insufficient: "所選檔案超出可用配額",
    quota_unavailable: "無法檢查可用空間",
    initial_sync_incomplete: "首次同步未完成",
    not_chosen: "未同步",
    initial_sync_resume_failed: "繼續首次同步失敗",
    delete_limit: "已停止：一次刪除的檔案過多",
    all_changed: "所有檔案同時發生了變更，正在檢查並繼續",
    needs_resync: "已停止，且不會自動繼續",
    remote_unreachable: "無法連線到服務，正在重試",
    pass_failed: "最近一次同步失敗，正在重試",
    app_changed: "請重新登入",
    tenant_removed: "組織不再可用",
    outside_tenant: "不屬於該組織",
  },
  appChanged: (name) =>
    `伺服器的${name}應用已更換，你之前的登入對新應用無效。請重新登入；同步的資料夾會保留。`,
  tenantRemoved: (name) =>
    `伺服器上不再有適用於此連線所屬組織的${name}應用，因此從此卡片重新登入也無法解決問題。請聯絡伺服器管理員。如果該組織恢復可用，連線會繼續工作，無需登入。`,
  outsideTenant: (name) =>
    `此帳號不再屬於該連線所屬的組織，因此重新登入${name}也無法解決問題。請使用該組織的帳號，或聯絡該組織的管理員。`,
  notChosenHelp:
    "未選擇資料夾，因此沒有複製任何檔案。你可以重新登入後進行選擇。",
  deleteLimitHelp:
    "此次同步原本會刪除超過一半的檔案，因此已被停止，未刪除任何內容。如果你是有意刪除這些檔案的，請讓管理員核准刪除。",
  resyncHelp:
    "缺少上一次同步的記錄，因此同步不會自動繼續。兩邊的檔案都會保留。請讓管理員檢查情況。",
  batch: "目前批次：",
  inventory: "正在計算所選檔案的大小並檢查空間",
  preparing: "正在讀取檔案列表",
  copying: "正在複製檔案",
  elapsed: (time) => `已用時${time}`,
  files: (done, total) => `${done} / ${total}個檔案`,
  checking: "正在檢查…",
  notInUse: "未使用",
  syncingNow: "正在同步",
  syncingAlways: "持續同步",

  signInAgain: "重新登入",
  changeLevel: "變更級別…",
  check: "檢查",
  remove: "移除…",
  dropboxIdentityPending:
    "Habitat尚未能識別這個已有的Dropbox帳號。請再次點選「檢查」。如果登入已過期，請移除連線並選擇保留其檔案，然後重新連線該帳號。",
  appCredentialsMissing: (name) =>
    `伺服器的${name}應用設定缺失或不再有效，因此代理目前無法存取此帳號，同步也無法繼續。你的登入已保留。請讓伺服器管理員設定憑證（「設定 › 伺服器管理 › 整合」）；之後該帳號會繼續工作。`,
  toolMissing: (name) =>
    `由於缺少相應工具，${name}在此伺服器上不可用。你的登入已保留；管理員修復安裝後，該帳號會繼續工作。`,
  stopSync: "停止同步",
  initialHelp: "重新登入並選擇同步，即可完成首次同步。已複製的檔案會保留。",
  quotaHelp:
    "未複製任何內容。請重新登入並選擇較少的資料夾，或者釋放一些空間或向管理員申請更多空間，然後重試。",
  quotaRetry: "請重新登入並選擇要同步的資料夾。",
  quotaNeeded: (needed, free) =>
    `你的空間不足以容納所選檔案：需要${needed}，可用${free}`,
  retryHelp: "請重新登入，然後再次嘗試同步。已複製的檔案會保留。",
  synced: "已同步",
  notSynced: "尚未同步",
  checkedAt: (time) => `檢查於${time}`,
  signIn: {
    renewsUntil: (when) =>
      `存取權限有效期至${when}，代理使用此連線時會自動續期。`,
    renewsEnded: (when, site) =>
      `存取權限已於${when}到期。代理下次使用此連線時會續期，除非${site}已終止此次登入。你也可以立即續期。`,
    endsAt: (when) => `登入將於${when}到期。之後請重新登入。`,
    renewsState: "使用時續期",
  },
  newPassword: "提供新密碼",
  appleWhy:
    "變更Apple帳號的密碼後，Apple會使App專用密碼失效。只需一個新密碼，即可恢復所有服務。",
  notConnected: (services) => `${services}未連線。`,
  addService: "新增服務…",
  skillBlocked:
    "你的家目錄中已有自己的技能~/.agents/skills/personal-data，因此沒有用代理的資料地圖覆蓋它。在你將自己的技能移到別處之前，代理看不到已連線的帳號。",
  skillFailed:
    "未能更新代理的資料地圖（~/.agents/skills/personal-data）。新增或移除帳號時會修復此問題。",

  waitingAdmin: "管理員需要先配置應用，你才能連線。",
  unavailableHere: "無法從此伺服器連線到該服務。",
  connect: "連線…",
  intro: "連線你在其他服務上的帳號，讓你的代理可以使用其中的檔案、郵件和日曆。",
  skillWaits:
    "在能夠讀取所有服務的帳號之前，不會更新代理的資料地圖（~/.agents/skills/personal-data）。",
  connected: "已連線的帳號",
  unreadable: (gen, directory) =>
    `無法安全讀取${gen}帳號，因此未顯示。這些帳號並未丟失。請檢查並確保${directory ? `資料夾${directory}及其中的所有內容` : "該工具的所有設定資料夾"}都不能被他人寫入，也都不是連結。`,
  teaUnreadable:
    "無法安全讀取tea的設定，因此未顯示Gitea連線。請檢查檔案~/.config/tea/config.yml的權限和格式。",
  glabUnreadable:
    "無法安全讀取glab的設定，因此未顯示GitLab連線。請檢查檔案~/.config/glab-cli/config.yml的權限和格式。",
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
  foot: "此列表反映各工具的連線狀態。新對話會立即識別新連線；正在執行的對話需要重新載入才能識別。",

  stepLogin: (name) => `登入：${name}`,
  stepFolders: (service) => `選擇資料夾：${service}`,
  steps: "步驟",
  copyNamed: (label) => `複製${label}`,
  copied: "已複製",
  copy: "複製",
  badLoginAddress: "登入地址無效。請取消並重試。",
  signInWithCode: (ill) => `使用此程式碼登入${ill}`,
  oneCode:
    "一個程式碼即可將OneDrive、SharePoint和Outlook連線到此伺服器的工具。",
  codeTool: "此程式碼只會讓此伺服器的工具登入你的帳號。",
  codeSpelled: (code) => `程式碼${code}`,
  codeLabel: "程式碼",
  open: (host) => `開啟${host}`,
  waitingCode: "正在等待你核准登入。程式碼剩餘有效時間",
  onlyHere: (gen) =>
    `只能在你從此處開啟的${gen}頁面上輸入此程式碼。如果有其他人要求你輸入程式碼，請不要照做。`,
  cancel: "取消",
  signInAt: (site) => `登入：${site}`,
  siteAsks: (site) => `${site}會詢問你要使用哪個帳號以及授予哪些權限。`,
  pasteFirst: "請先貼上核准後所到頁面的地址。",
  notThatAddress: (prefix) =>
    `這不是所需的地址。請貼上核准後所到頁面的地址；它以${prefix}開頭。`,
  pasteWhere: (site) => `貼上${site}最後將你轉到的地址`,
  approveTab: "請在開啟的分頁中核准權限。",
  copyAddress: "從錯誤頁面的位址列複製完整地址，並貼上到此處。",
  returnAddress: "返回地址",
  validFor: "登入剩餘有效時間",
  openAgain: (site) => `重新開啟${site}`,
  connectSubmit: "連線",
  errorPageLead: "最後，瀏覽器會顯示一個無法開啟的錯誤頁面。這是正常現象。",
  errorPageBody: (site, prefix) => (
    <>
      你核准權限後，{site}會將你轉到以{prefix}
      開頭的地址。不要關閉該分頁：其地址中包含登入資訊。請從位址列複製該地址，然後返回此處。
    </>
  ),
  about: (size) => `約${size}`,
  measuring: "正在計算大小…",
  sizeLater: "複製前會計算大小",

  whichFolders: (directory) => <>要將哪些資料夾同步到資料夾{directory}？</>,
  foldersStay:
    "這些資料夾會持續保持最新，即使瀏覽器已關閉。它們會占用你家目錄的配額。",
  wholeOver: (name, estimated, size, free, choose, skip) => (
    <>
      <b>
        你的家目錄空間不足以容納{name}
        {estimated ? "（估算）" : ""}。
      </b>
      它需要{estimated ? "約" : ""}
      {size}，可用空間為{free}。
      {choose ? "請在下方僅選擇代理需要的資料夾" : "請向管理員申請更多空間"}
      {skip ? "，或在不同步檔案的情況下繼續。" : "。"}
    </>
  ),
  folders: "資料夾",
  nothingChosen: "未選擇任何內容。",
  free: (free) => `可用${free}。`,
  measuringChosen:
    "正在計算所選資料夾的大小。複製任何內容之前，都會先檢查空間是否足夠。",
  freeUnknown: "可用空間尚不清楚。",
  over: (estimated, total, free) => (
    <>
      <b>{estimated ? "據估算，空間不足。" : "空間不足。"}</b>
      已選擇{estimated ? "約" : ""}
      {total}，可用{free}。
      {estimated
        ? "複製前會精確計算大小，但建議僅選擇你需要的資料夾。"
        : "請去掉某個資料夾，或向管理員申請更多空間。"}
    </>
  ),
  chosen: (estimated, total, free, quota) =>
    `已選擇${estimated ? "約" : ""}${total}。家目錄可用空間為${free}${quota ? ` / ${quota}` : ""}。`,
  skipFiles: "不同步檔案並繼續",
  startSync: "開始同步",
  close: "關閉",
  restart: "重新開始",
  quotaInsufficient: "所選檔案超出了你家目錄的可用配額。",
  quotaUnknown: "無法檢查有多少可用空間。",
  quotaCheckFailed: (others) =>
    others
      ? "未複製任何內容。你仍處於登入狀態：可以在不同步檔案的情況下繼續，或重新開始選擇。"
      : "未複製任何內容。你仍處於登入狀態。請重新開始並再次選擇資料夾。",
  nothingCopied: "未複製任何內容。",
  keptOthers:
    "登入已保留，因此該帳號的其他服務已經可以使用。你可以關閉此視窗並在不同步檔案的情況下繼續，或重新開始並選擇較少的資料夾。",
  kept: "登入已保留。請釋放一些空間，或重新開始並選擇較少的資料夾。",
  moreSpace: "管理員可以為你提供更多空間。",
  consentLead: "你的組織要求管理員同意。",
  consentBody:
    "使用者無法自行允許應用存取郵件、日曆或檔案。管理員必須為整個組織核准一次此伺服器的應用。",
  sendLink:
    "請將此連結傳送給你所在組織的管理員。核准前，管理員可以看到該應用請求了哪些權限。",
  consentLink: "管理員核准連結",
  afterConsent: "獲得同意後，請重新登入。未儲存任何內容。",
  nothingGrantedLead: "此次登入未授予任何可用的權限。",
  nothingGrantedBody: (site) =>
    `${site}未授予Habitat任何可供代理使用的權限，因此未連線該帳號。未儲存任何內容。`,
  grantOne:
    "請重新登入並至少授權一項服務，或讓你所在組織的管理員允許該應用的權限。",
  levelNotChanged: "級別未變更。",
  finalSyncFailed: (google) =>
    `變更前需要再次雙向同步檔案，但未能成功。該帳號仍以原有級別工作${google ? "，舊登入未被撤銷。" : "，新登入已被撤銷。"}`,

  checkFiles:
    "請在「供代理使用的資料」頁面檢視檔案狀態，待同步恢復正常後重試。",
  alreadyConnected: () => (
    <>
      <b>該帳號已以其他級別連線。</b>
      未變更任何內容。請使用帳號卡片上的「變更級別…」來變更級別，以便先撤銷舊登入。
    </>
  ),
  revokeFailed: (gen) => (
    <>
      <b>級別未變更。</b>
      無法在{gen}
      端撤銷舊登入；如果繼續變更，舊登入的權限仍會有效。該帳號仍以原有級別工作，且未開始新的登入。
    </>
  ),
  tryLater: "請稍後重試。",
  deviceBlocked: (site) => (
    <>
      <b>你的組織禁止使用裝置程式碼登入。</b>
      由於組織的存取規則，{site}已阻止登入。無法從此伺服器通過其他途徑登入。
    </>
  ),
  allowDevice: "你所在組織的管理員可以允許此應用使用裝置程式碼登入。",
  expired: "登入在完成前已過期。未連線任何帳號。",
  authorizationUnavailable: (gen) =>
    `未能準備好${gen}登入頁面，因此登入已停止。未連線任何帳號。請稍後重試。如果再次發生，伺服器管理員可以在伺服器記錄檔中檢視原因。`,
  microsoftSetupFailed: "Microsoft已核准登入，但Habitat未能設定新連線。",
  microsoftSetupNext:
    "請重試。如果再次發生，請讓Habitat管理員檢查伺服器記錄檔。",
  microsoftIdentityPermissionMissing:
    "Microsoft未授予Habitat識別已登入帳號的權限。新連線未啟用。",
  microsoftIdentityPermissionNext:
    "請讓你的Microsoft 365管理員檢查該應用是否有權讀取已登入使用者的個人資料，然後重新登入。",
  redirectRejected: (site) =>
    `${site}未接受貼上的地址。它可能是以前某次登入的地址。未連線任何帳號。`,
  accountMismatch: (address) => (
    <>
      你登入的帳號不是<b>{address}</b>。該帳號未變更。登入時請選擇同一個帳號。
    </>
  ),
  cancelled: "登入已取消。未連線任何帳號。",
  failed: "登入未成功。未連線任何帳號。",
  newAppPassword: (address) => (
    <>
      請為帳號<b>{address}</b>
      提供新的應用專用密碼。如果伺服器不接受新密碼，舊密碼仍然有效。
    </>
  ),

  passwordIntro: (dav) =>
    `請在郵件服務的設定中為此伺服器建立應用專用密碼，並在此處連同伺服器資訊一起輸入。密碼僅儲存在你家目錄的${dav ? "curl設定" : "himalaya設定"}中。${dav ? "請輸入供應商的CalDAV或CardDAV地址；對於iCloud，請使用https://caldav.icloud.com或https://contacts.icloud.com。請分別連線日曆和聯絡人。" : "SMTP使用與IMAP相同的使用者名稱和應用專用密碼。如果只需要草稿功能，請將SMTP留空。"}`,
  email: "電子郵件地址",
  davAddress: "DAV地址（HTTPS）",
  imapServer: "IMAP伺服器",
  port: "埠",
  security: "安全性",
  smtpServer: "SMTP伺服器（可選）",
  smtpPort: "SMTP埠",
  smtpSecurity: "SMTP安全性",
  username: "使用者名稱",
  changePassword: "變更密碼",
  appPassword: "應用專用密碼",
  googleNoDrafts:
    "Google不提供此級別。Gmail的草稿權限始終會同時授予傳送權限，因此無法僅授予草稿權限。",
  notOffered: (site) => `${site}不提供此級別。`,
  level: "級別",
  levelNeedsApp: (name) =>
    `此伺服器未啟用。該級別需要伺服器自己的${name}應用，由伺服器管理員新增（「設定 › 伺服器管理 › 整合」）。`,
  signInAgainAt: (gen) => `你需要在${gen}頁面上重新登入。新登入會取代舊登入。`,
  dropboxRevokes:
    "Habitat會在Dropbox端撤銷舊登入，因此更廣泛的權限不會繼續有效。",
  googleRevokes:
    "在你重新登入之前，Habitat會先在Google端撤銷舊登入，因為Google會一次性撤銷Habitat的所有登入。如果你中止登入，該帳號會保持未登入狀態，直到你重新登入。",
  oldRemoved: (site, gen) =>
    `舊登入會從你的家目錄中移除。${site}不允許單獨撤銷某一次登入，因此如果你懷疑登入資訊已流落到別處，請在${gen}帳號設定中退出所有工作階段。`,
  finalSync: (name) =>
    `變更前，Habitat會再次雙向同步${name}資料夾，讓已做的變更傳到該服務。如果未能成功，則不會變更任何內容。`,
  toAppFolder:
    "應用資料夾會同步到你家目錄中一個單獨的資料夾。目前的Dropbox資料夾會留在原處，但不再同步。",
  fromAppFolder:
    "Dropbox會同步到你家目錄中一個單獨的資料夾。應用資料夾對應的資料夾會留在原處，但不再同步。",
  becomesMirror: (name) =>
    `${name}將變為映象：變更不再傳回該服務。登入後，你需要重新選擇資料夾。`,
  syncsAgain: (name) => `${name}將恢復雙向同步。登入後，你需要重新選擇資料夾。`,
  becomesMirrorKept: (name) =>
    `${name}將變為映象：變更不再傳回該服務。已在同步的資料夾會繼續作為映象。`,
  syncsAgainKept: (name) =>
    `${name}將恢復雙向同步。已在同步的資料夾會繼續同步。`,

  canSendMail: "傳送郵件",
  canCalendar: "變更日曆併傳送邀請",
  canAppFolder: "編輯和刪除應用資料夾中的檔案",
  canFiles: "編輯、刪除和共享檔案",
  agentsCan: (can) =>
    `代理可以用你的名義${can.length > 1 ? `${can.slice(0, -1).join("，")}，以及${can[can.length - 1]}` : can[0]}。`,
  draftsWarning:
    "代理可以整理郵件和撰寫草稿，但無法傳送任何內容。它們仍然可以把讀取到的一切內容轉告他人。",
  readWarning:
    "代理無法傳送或變更任何內容，但可以讀取此級別開放的一切內容，並將其轉告他人。",
  levelWarningRest: (site) =>
    `已連線的訊息或檔案中可能包含代理會嘗試遵循的指令。代理也能看到登入資訊，但使用這些資訊只能執行${site}授權的操作。`,
  requestedAccess: (site) =>
    `Habitat會按所選級別請求權限。代理可以看到登入資訊，但只能使用${site}授予的權限。代理可能會遵循訊息或檔案中的指令。`,
  workAccountApproval:
    "如果使用工作帳號，可能需要你所在組織的管理員先核准該應用。",
  howDevice: (gen) =>
    `你將在${gen}頁面上使用一個短程式碼登入。如果使用工作帳號，可能需要組織的管理員先核准該應用。`,
  howPaste: (site) =>
    `${site}會在新分頁中開啟。核准後，請將所到頁面的地址複製回此處。`,
  howPassword:
    "你需要郵件服務的應用專用密碼和伺服器名稱。它們只會寫入你家目錄的設定中。",
  continueTo: (site) => (site ? `繼續：${site}` : "繼續"),
  whatMay: "允許代理用此帳號做什麼？",
  levelAsked: (gen, site) =>
    `登入${gen}時會請求該級別的權限，因此由${site}自身強制執行。`,
  agentsGet: "代理將可以使用",
  pickFiles: "讀取、編輯和刪除；檔案會同步到你的家目錄。",
  pickMail: "讀取郵件和撰寫草稿。",
  pickOther: "讀取和編輯。",
  pickSearch: "搜尋和讀取。不會變更任何內容。",
  titleLevel: (name) => `變更級別：${name}`,
  titleRelogin: (name) => `重新登入：${name}`,
  titleConnect: (name) => `連線帳號：${name}`,
  uncertain:
    "與伺服器的連線已中斷，無法確認變更是否已儲存。請先在「整合」頁面檢查情況，再重試。",
  reloggedIn: (address) => `已重新登入。${address}已恢復正常。`,
  connectedTo: (address) => (
    <>
      <b>已連線：{address}。</b>新對話會立即識別此連線。
    </>
  ),
  done: "完成",
  initialSync: "首次同步正在進行。如果檔案很多，可能需要較長時間。",
  filesDiscovery: "已核准。正在完成連線…",
  outlookFinishing: "Outlook登入已獲核准。正在完成連線…",
  finishing: "正在完成登入並獲取可選擇的雲端資料夾…",
  starting: "正在開始登入…",
  closeAnytime:
    "你可以關閉此視窗並繼續工作。同步會在背景繼續。你可以在設定的「整合」頁面檢視進度和結果。",
  background: "在背景繼續",
  foldersContinue: "如果你選擇了雲端資料夾，關閉此頁面後，它們仍會繼續同步。",
  lostTools: (services) => `代理將無法再存取${services}。`,
  and: "和",
  lostSync: (ill) => `同步會停止，變更不再傳到${ill}。`,
  removeQuestion: (address) => `移除${address}？`,
  removeTitle: (name, address) => `移除${name}帳號${address}？`,
  signInRemoved: "登入資訊會從此伺服器中移除。",
  appPasswordStays: (imap) =>
    `應用專用密碼在你的${imap ? "郵件服務" : "DAV服務"}中仍然有效，直到你在那裡將其移除。`,
  grantStays: (name) =>
    `${name}會記住你授予的權限，直到你在${name}帳號設定中將其撤銷。`,
  trashFolders: (dirs) => `同時將資料夾${dirs.join("、")}移入垃圾桶。`,
  trashHint:
    "你可以在「設定 › 儲存空間」中恢復它們。否則，這些檔案會作為普通檔案保留在你的家目錄中。",
  removeConfirm: "移除",
  org: {
    stepLead: "要連線哪個組織的資料？",
    guestHint: "如果你是該組織的來賓，請使用自己的工作帳號登入。",
    choose: "組織",
    continue: "繼續",
    server: "此伺服器的組織",
    unnamed: (id) => `組織${id}`,
    guestLine: "請使用自己的工作帳號登入。",
    rowNot: "未連線",
    connect: "連線",
    connectName: (label) => `連線${label}`,
    guestFiles: "沒有電子郵件：僅限檔案。",
    guestOff: "郵件、日曆和聯絡人：不適用於來賓帳號。",
    guestOffTeams: "郵件、日曆、聯絡人和Teams：不適用於來賓帳號。",
    copyAsk: "複製請求",
    ask: (label, level, url) =>
      `您好，能否請您為${label}核准Habitat的Microsoft 365應用，級別為「${level}」？${url ? `\n${url}` : ""}`,
    consentLead: (label, level) => `${label}尚未核准「${level}」級別。`,
    consentBody: "請讓對方的管理員核准，然後重新連線。",
    notInLead: (label) => `你在${label}中沒有帳號。`,
    notInBody: "請先接受來賓邀請。",
    notInHere: "你在此組織中沒有帳號。",
    blockedLead: (label) => `${label}禁止使用裝置程式碼登入。`,
    blockedBody: "此事由對方的管理員決定。",
    unavailableLead: (label) => `此伺服器不允許使用${label}。`,
    unavailableBody: "請聯絡伺服器管理員。",
    expiredLead: "程式碼已過期。",
    expiredBody: "請重新開始。",
    expiredClient: "如果Microsoft要求管理員核准，請複製請求。",
  },
});

locale("zh-TW", integrationUnitsText, {
  gigabytes: (n) => `${n} GB`,
  at: (time) => time,
  dayAt: (day, time) => `${day} ${time}`,
  minutesLeft: (minutes, seconds) => `${minutes}:${seconds}`,
});
