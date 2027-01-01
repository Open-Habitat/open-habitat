import { locale } from "../../../i18n";
import { integrationsText, integrationUnitsText } from "../../integrations";

locale("zh-CN", integrationsText, {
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
      name: "电子邮件（IMAP）",
      site: "邮件服务器",
      gen: "邮件服务器",
      ill: "邮件服务器",
    },
    caldav: {
      name: "日历（CalDAV）",
      site: "DAV服务器",
      gen: "DAV服务器",
      ill: "DAV服务器",
    },
    carddav: {
      name: "联系人（CardDAV）",
      site: "DAV服务器",
      gen: "DAV服务器",
      ill: "DAV服务器",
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
    zoom: { meetings: "Zoom 会议" },
    atlassian: { jira: "Jira任务", confluence: "Confluence页面" },
    trello: { trello: "Trello看板和卡片" },
    iprally: { patents: "专利搜索" },
    google: {
      mail: "Gmail",
      calendar: "Google日历",
      contacts: "Google通讯录",
      drive: "Google Drive",
    },
    microsoft: {
      mail: "Outlook邮件",
      calendar: "Outlook日历",
      contacts: "联系人",
      onedrive: "OneDrive和SharePoint",
      sharepoint: "SharePoint",
      teams: "Teams聊天和频道",
    },
    imap: {
      mail: "邮件",
      calendar: "日历（CalDAV）",
      contacts: "联系人（CardDAV）",
    },
    caldav: { calendar: "日历（CalDAV）" },
    carddav: { contacts: "联系人（CardDAV）" },
    dropbox: { dropbox: "Dropbox" },
    apple: {
      mail: "iCloud邮件",
      calendar: "iCloud日历",
      contacts: "iCloud通讯录",
    },
    gitea: { git: "将Git代码仓库用作工作区" },
    gitlab: { git: "gitlab.com或公司自有的GitLab" },
  },
  firstSyncBackups:
    "首次同步时被替换或移除的本地文件按日期保存在 ~/.local/share/rclone/first-sync-backups/ 中，旧版的备份仍在同一 rclone 目录下的 *-backups 文件夹中。",
  cloudFolder:
    "同步的Dropbox文件夹可以在你自己的电脑和智能体之间传递文件。例如，你可以在其中共享截图，或让智能体把你想存到自己电脑上的邮件附件保存到那里。请在自己的电脑上也同步同一个文件夹。",
  onDemandFiles:
    "智能体通过Microsoft的搜索功能查找文件，并将需要的文件获取到你的主目录中。只读：本地修改不会传回该服务。写入需要“完全”或“除发送消息外的全部操作”级别。",
  onDemandFilesWrite:
    "智能体通过Microsoft的搜索功能查找文件，并获取需要的文件。它们可以将文件保存到OneDrive和SharePoint、创建文件夹，以及移动、重命名和复制文件。删除和共享前会先请求许可。编辑获取的副本并不会自动将其保存回去，也不会同步整个文档库。",
  notGranted: "未授予。智能体无法访问此项。",
  drafts: "可以读取、整理和撰写草稿。无法发送。",
  readFiles: "只读。此文件夹是镜像：更改不会传回该服务，下次同步时会被覆盖。",
  readMail: "只读。无法更改或发送任何内容。",
  readCalendar: "只读。无法创建日程或发送邀请。",
  readOnly: "只读。",
  teamsFull:
    "可以读取、搜索消息，并向聊天和频道发送消息。每次发送前都会先请求许可。",
  teamsRead: "只读。无法发送消息。",
  teamsChatsOnly: "仅限聊天：无法访问频道消息。",
  teamsChannelsOnly: "仅限频道：无法访问聊天。",
  teamsNotGranted: "智能体无法访问Teams消息。",
  levels: {
    atlassian: {
      read: {
        name: "只读",
        sum: "请求读取和搜索权限。登录后请检查实际授予的权限范围：Atlassian可能会要求你同意更广泛的权限。",
      },
      full: {
        name: "读取和写入",
        sum: "请求读取和编辑Jira任务与Confluence页面的权限。你的账号权限和资源权限仍然适用。",
      },
    },
    trello: {
      read: {
        name: "只读",
        sum: "仅请求读取权限。Pi只能提出请求，无法限制授权范围：Trello可能会授予更多权限。只有管理员才能在Atlassian的MCP设置中可靠地阻止写入。连接会显示实际授予的权限。",
      },
      full: {
        name: "读取和写入",
        sum: "请求读取和编辑看板、卡片、Inbox和Planner的权限，但不包括管理Workspace的权限。Workspace和看板的权限仍然适用。",
      },
    },
    microsoft: {
      full: {
        name: "完全",
        sum: "智能体可以用你的名义读取、编辑和发送内容，包括Teams消息。每次发送前都会先请求许可。",
      },
      nosend: {
        name: "除发送消息外的全部操作",
        sum: "智能体可以读取和编辑所有内容、读取Teams消息并撰写邮件草稿，但无法发送邮件或Teams消息。更改日历时仍会发送邀请，也可以共享文件。",
      },
      drafts: {
        name: "可写草稿，其余只读",
        sum: "智能体可以读取邮件和Teams消息，并撰写邮件草稿。不会从账号向外发送任何内容：包括邮件、Teams消息、日历邀请和共享链接。",
      },
      read: {
        name: "只读",
        sum: "智能体可以读取邮件、Teams消息、日历、联系人和文件，但不会更改任何内容。",
      },
    },
    google: {
      full: {
        name: "完全",
        sum: "智能体可以用你的名义读取、编辑和发送内容。",
      },
      drafts: { name: "可写草稿，不可发送", sum: "" },
      read: {
        name: "只读",
        sum: "智能体可以读取Gmail、日历、联系人和Drive，但不会更改任何内容。",
      },
    },
    dropbox: {
      full: {
        name: "整个Dropbox",
        sum: "智能体可以读取、编辑、删除和共享你的所有文件。",
      },
      app_folder: {
        name: "仅应用文件夹",
        sum: "智能体只能看到Dropbox的Apps文件夹中该应用自己的文件夹，完全看不到你Dropbox中的其他内容。",
      },
      read: {
        name: "只读",
        sum: "智能体可以读取你的所有文件，但不会更改、删除或共享它们。",
      },
    },
  },
  appFolder: "仅限该应用的文件夹，双向同步。Dropbox中的其他内容不可见。",
  syncBoth: "与你的主目录双向同步。智能体可以编辑、删除和共享。",
  mirror:
    "镜像：文件会复制到你的主目录，但更改不会传回。在该文件夹中所做的更改会在下一轮同步时被覆盖。",
  mailFull: "可以读取、整理、撰写草稿和发送。",
  calendarFull: "可以读取和编辑。包含参与者的日程会发送邀请。",
  full: "可以读取和编辑。",
  custom: "自定义",
  limited: "受限",
  oneDrive: "OneDrive",
  missingSend: (name) => `${name}：发送`,
  missingEdit: (name) => `${name}：编辑`,
  readFolder: (folder) => (
    <>只读。文件夹{folder}是镜像：更改不会传回该服务，下次同步时会被覆盖。</>
  ),
  folder: (folder) => <>文件夹{folder}，智能体可以使用普通文件工具访问</>,
  himalaya: (command) => <>智能体使用{command}获取和读取邮件，并撰写草稿</>,
  skill: "智能体通过personal-data技能使用此项",
  codeHosts: "代码托管服务",
  dataForAgents: "智能体可用数据",
  limitsLead: "对于你在此处连接的账号，智能体可以使用服务授予的一切权限。",
  limitsBody:
    "如果授权允许，它们可以用你的名义发送邮件、更改日历，以及编辑或删除文件；而且，已连接的消息或文件中可能包含智能体会尝试遵循的指令。授予的权限是服务自身设定的边界：即使智能体出错，或有人试图操纵它，这一边界仍然有效。但它无法防止以下情况：",
  limitHome:
    "智能体以你的用户身份运行，因此也可以读取你主目录中的登录信息。如果这些信息流落到别处，他人可以用它做到智能体能做的事，但不会更多。",
  limitTell: "智能体可以把它有权读取的一切内容转告他人。只读并不能阻止读取。",
  limitModes:
    "智能体工具自带的“安全模式”只是指令，并非边界。真正的边界是服务授予的权限。",
  narrowedMicrosoft: (missing, reconnect) => (
    <>
      <strong>
        {missing ? `不可用：${missing}。` : "部分Microsoft权限不可用。"}
      </strong>
      Habitat无法判断权限是在等待批准，还是被你的组织禁止。
      {reconnect && "批准后请检查连接。如果仍缺少权限，请重新登录。"}
    </>
  ),
  permissionUnavailable: "不可用",
  narrowedSelf: (missing) => (
    <>
      <strong>登录时未授予：</strong>
      {missing}。智能体无法访问这些内容。如有需要，请重新登录并授予权限。Google
      Workspace管理员也可以限制权限。
    </>
  ),
  granted: (n) => `已授予的权限（${n}）`,
  askedNotGranted: "已请求，未授予",
  warnLead: "智能体可以读取和使用你在此处连接的一切内容。",
  warnBody:
    "它们可以用你的名义发送邮件、更改日历，以及编辑或删除文件。已连接的消息或文件中也可能包含智能体会尝试遵循的指令。请仅连接你希望智能体使用的内容。",
  state: {
    ok: "正常",
    syncing: "正在同步",
    sync_failed: "同步失败",
    credentials_rejected: "用户名或密码无效",
    login_expired: "登录已过期",
    unreachable: "无法连接到服务器",
    sync_restarting: "同步已停止，正在重新启动",
    quota_full: "配额已满，同步已停止",
    unknown: "无法获取状态",
    paused: "已暂停",
    pending_first_sync: "首次同步后检查",
  },
  failure: {
    quota_insufficient: "所选文件超出可用配额",
    quota_unavailable: "无法检查可用空间",
    initial_sync_incomplete: "首次同步未完成",
    not_chosen: "未同步",
    initial_sync_resume_failed: "继续首次同步失败",
    delete_limit: "已停止：一次删除的文件过多",
    all_changed: "所有文件同时发生了更改，正在检查并继续",
    needs_resync: "已停止，且不会自动继续",
    remote_unreachable: "无法连接到服务，正在重试",
    pass_failed: "最近一次同步失败，正在重试",
    app_changed: "请重新登录",
    tenant_removed: "组织不再可用",
    outside_tenant: "不属于该组织",
  },
  appChanged: (name) =>
    `服务器的${name}应用已更换，你之前的登录对新应用无效。请重新登录；同步的文件夹会保留。`,
  tenantRemoved: (name) =>
    `服务器上不再有适用于此连接所属组织的${name}应用，因此从此卡片重新登录也无法解决问题。请联系服务器管理员。如果该组织恢复可用，连接会继续工作，无需登录。`,
  outsideTenant: (name) =>
    `此账号不再属于该连接所属的组织，因此重新登录${name}也无法解决问题。请使用该组织的账号，或联系该组织的管理员。`,
  notChosenHelp:
    "未选择文件夹，因此没有复制任何文件。你可以重新登录后进行选择。",
  deleteLimitHelp:
    "此次同步原本会删除超过一半的文件，因此已被停止，未删除任何内容。如果你是有意删除这些文件的，请让管理员批准删除。",
  resyncHelp:
    "缺少上一次同步的记录，因此同步不会自动继续。两边的文件都会保留。请让管理员检查情况。",
  batch: "当前批次：",
  inventory: "正在计算所选文件的大小并检查空间",
  preparing: "正在读取文件列表",
  copying: "正在复制文件",
  elapsed: (time) => `已用时${time}`,
  files: (done, total) => `${done} / ${total}个文件`,
  checking: "正在检查…",
  notInUse: "未使用",
  syncingNow: "正在同步",
  syncingAlways: "持续同步",

  signInAgain: "重新登录",
  changeLevel: "更改级别…",
  check: "检查",
  remove: "移除…",
  dropboxIdentityPending:
    "Habitat尚未能识别这个已有的Dropbox账号。请再次点击“检查”。如果登录已过期，请移除连接并选择保留其文件，然后重新连接该账号。",
  appCredentialsMissing: (name) =>
    `服务器的${name}应用设置缺失或不再有效，因此智能体目前无法访问此账号，同步也无法继续。你的登录已保留。请让服务器管理员设置凭据（“设置 › 服务器管理 › 集成”）；之后该账号会继续工作。`,
  toolMissing: (name) =>
    `由于缺少相应工具，${name}在此服务器上不可用。你的登录已保留；管理员修复安装后，该账号会继续工作。`,
  stopSync: "停止同步",
  initialHelp: "重新登录并选择同步，即可完成首次同步。已复制的文件会保留。",
  quotaHelp:
    "未复制任何内容。请重新登录并选择较少的文件夹，或者释放一些空间或向管理员申请更多空间，然后重试。",
  quotaRetry: "请重新登录并选择要同步的文件夹。",
  quotaNeeded: (needed, free) =>
    `你的空间不足以容纳所选文件：需要${needed}，可用${free}`,
  retryHelp: "请重新登录，然后再次尝试同步。已复制的文件会保留。",
  synced: "已同步",
  notSynced: "尚未同步",
  checkedAt: (time) => `检查于${time}`,
  signIn: {
    renewsUntil: (when) =>
      `访问权限有效期至${when}，智能体使用此连接时会自动续期。`,
    renewsEnded: (when, site) =>
      `访问权限已于${when}到期。智能体下次使用此连接时会续期，除非${site}已终止此次登录。你也可以立即续期。`,
    endsAt: (when) => `登录将于${when}到期。之后请重新登录。`,
    renewsState: "使用时续期",
  },
  newPassword: "提供新密码",
  appleWhy:
    "更改Apple账号的密码后，Apple会使App专用密码失效。只需一个新密码，即可恢复所有服务。",
  notConnected: (services) => `${services}未连接。`,
  addService: "添加服务…",
  skillBlocked:
    "你的主目录中已有自己的技能~/.agents/skills/personal-data，因此没有用智能体的数据地图覆盖它。在你将自己的技能移到别处之前，智能体看不到已连接的账号。",
  skillFailed:
    "未能更新智能体的数据地图（~/.agents/skills/personal-data）。添加或移除账号时会修复此问题。",

  waitingAdmin: "管理员需要先配置应用，你才能连接。",
  ruleOffersNone: "管理员已暂停关联此服务的账号。",
  ruleNoRegisteredLevel: "管理员允许的级别未注册应用。请联系管理员。",
  ruleLevelChoices: "管理员已限制访问权限。请选择可用的级别。",
  rulePausesAccount:
    "管理员已暂停使用此账号。账号和密码都会保留，规则取消后即可继续使用。你也可以移除此账号。",
  unavailableHere: "无法从此服务器连接到该服务。",
  connect: "连接…",
  intro:
    "连接你在其他服务上的账号，让你的智能体可以使用其中的文件、邮件和日历。",
  skillWaits:
    "在能够读取所有服务的账号之前，不会更新智能体的数据地图（~/.agents/skills/personal-data）。",
  connected: "已连接的账号",
  unreadable: (gen, directory) =>
    `无法安全读取${gen}账号，因此未显示。这些账号并未丢失。请检查并确保${directory ? `文件夹${directory}及其中的所有内容` : "该工具的所有设置文件夹"}都不能被他人写入，也都不是链接。`,
  teaUnreadable:
    "无法安全读取tea的设置，因此未显示Gitea连接。请检查文件~/.config/tea/config.yml的权限和格式。",
  glabUnreadable:
    "无法安全读取glab的设置，因此未显示GitLab连接。请检查文件~/.config/glab-cli/config.yml的权限和格式。",
  addAnother: (provider, name) =>
    `再添加一个${
      provider === "imap"
        ? "电子邮件账号"
        : provider === "apple"
          ? "Apple ID"
          : provider === "gitea"
            ? "Gitea账号"
            : provider === "gitlab"
              ? "GitLab服务器"
              : provider === "trello"
                ? "Trello连接"
                : `${name}账号`
    }`,
  addAccount: "添加账号",
  otherServices: "其他服务",
  othersNote: "其他来源的邮件、日历或联系人，例如Fastmail或Nextcloud。",
  foot: "此列表反映各工具的连接状态。新对话会立即识别新连接；正在运行的对话需要重新加载才能识别。",

  stepLogin: (name) => `登录：${name}`,
  stepFolders: (service) => `选择文件夹：${service}`,
  steps: "步骤",
  copyNamed: (label) => `复制${label}`,
  copied: "已复制",
  copy: "复制",
  badLoginAddress: "登录地址无效。请取消并重试。",
  signInWithCode: (ill) => `使用此代码登录${ill}`,
  oneCode: "一个代码即可将OneDrive、SharePoint和Outlook连接到此服务器的工具。",
  codeTool: "此代码只会让此服务器的工具登录你的账号。",
  codeSpelled: (code) => `代码${code}`,
  codeLabel: "代码",
  open: (host) => `打开${host}`,
  waitingCode: "正在等待你批准登录。代码剩余有效时间",
  onlyHere: (gen) =>
    `只能在你从此处打开的${gen}页面上输入此代码。如果有其他人要求你输入代码，请不要照做。`,
  cancel: "取消",
  signInAt: (site) => `登录：${site}`,
  siteAsks: (site) => `${site}会询问你要使用哪个账号以及授予哪些权限。`,
  pasteFirst: "请先粘贴批准后所到页面的地址。",
  notThatAddress: (prefix) =>
    `这不是所需的地址。请粘贴批准后所到页面的地址；它以${prefix}开头。`,
  pasteWhere: (site) => `粘贴${site}最后将你转到的地址`,
  approveTab: "请在打开的标签页中批准权限。",
  copyAddress: "从错误页面的地址栏复制完整地址，并粘贴到此处。",
  returnAddress: "返回地址",
  validFor: "登录剩余有效时间",
  openAgain: (site) => `重新打开${site}`,
  connectSubmit: "连接",
  errorPageLead: "最后，浏览器会显示一个无法打开的错误页面。这是正常现象。",
  errorPageBody: (site, prefix) => (
    <>
      你批准权限后，{site}会将你转到以{prefix}
      开头的地址。不要关闭该标签页：其地址中包含登录信息。请从地址栏复制该地址，然后返回此处。
    </>
  ),
  about: (size) => `约${size}`,
  measuring: "正在计算大小…",
  sizeLater: "复制前会计算大小",

  whichFolders: (directory) => <>要将哪些文件夹同步到文件夹{directory}？</>,
  foldersStay:
    "这些文件夹会持续保持最新，即使浏览器已关闭。它们会占用你主目录的配额。",
  wholeOver: (name, estimated, size, free, choose, skip) => (
    <>
      <b>
        你的主目录空间不足以容纳{name}
        {estimated ? "（估算）" : ""}。
      </b>
      它需要{estimated ? "约" : ""}
      {size}，可用空间为{free}。
      {choose ? "请在下方仅选择智能体需要的文件夹" : "请向管理员申请更多空间"}
      {skip ? "，或在不同步文件的情况下继续。" : "。"}
    </>
  ),
  folders: "文件夹",
  nothingChosen: "未选择任何内容。",
  free: (free) => `可用${free}。`,
  measuringChosen:
    "正在计算所选文件夹的大小。复制任何内容之前，都会先检查空间是否足够。",
  freeUnknown: "可用空间尚不清楚。",
  over: (estimated, total, free) => (
    <>
      <b>{estimated ? "据估算，空间不足。" : "空间不足。"}</b>
      已选择{estimated ? "约" : ""}
      {total}，可用{free}。
      {estimated
        ? "复制前会精确计算大小，但建议仅选择你需要的文件夹。"
        : "请去掉某个文件夹，或向管理员申请更多空间。"}
    </>
  ),
  chosen: (estimated, total, free, quota) =>
    `已选择${estimated ? "约" : ""}${total}。主目录可用空间为${free}${quota ? ` / ${quota}` : ""}。`,
  skipFiles: "不同步文件并继续",
  startSync: "开始同步",
  close: "关闭",
  restart: "重新开始",
  quotaInsufficient: "所选文件超出了你主目录的可用配额。",
  quotaUnknown: "无法检查有多少可用空间。",
  quotaCheckFailed: (others) =>
    others
      ? "未复制任何内容。你仍处于登录状态：可以在不同步文件的情况下继续，或重新开始选择。"
      : "未复制任何内容。你仍处于登录状态。请重新开始并再次选择文件夹。",
  nothingCopied: "未复制任何内容。",
  keptOthers:
    "登录已保留，因此该账号的其他服务已经可以使用。你可以关闭此窗口并在不同步文件的情况下继续，或重新开始并选择较少的文件夹。",
  kept: "登录已保留。请释放一些空间，或重新开始并选择较少的文件夹。",
  moreSpace: "管理员可以为你提供更多空间。",
  consentLead: "你的组织要求管理员同意。",
  consentBody:
    "用户无法自行允许应用访问邮件、日历或文件。管理员必须为整个组织批准一次此服务器的应用。",
  sendLink:
    "请将此链接发送给你所在组织的管理员。批准前，管理员可以看到该应用请求了哪些权限。",
  consentLink: "管理员批准链接",
  afterConsent: "获得同意后，请重新登录。未保存任何内容。",
  nothingGrantedLead: "此次登录未授予任何可用的权限。",
  nothingGrantedBody: (site) =>
    `${site}未授予Habitat任何可供智能体使用的权限，因此未连接该账号。未保存任何内容。`,
  grantOne:
    "请重新登录并至少授权一项服务，或让你所在组织的管理员允许该应用的权限。",
  levelNotChanged: "级别未更改。",
  finalSyncFailed: (google) =>
    `更改前需要再次双向同步文件，但未能成功。该账号仍以原有级别工作${google ? "，旧登录未被撤销。" : "，新登录已被撤销。"}`,

  checkFiles: "请在“智能体可用数据”页面查看文件状态，待同步恢复正常后重试。",
  alreadyConnected: () => (
    <>
      <b>该账号已以其他级别连接。</b>
      未更改任何内容。请使用账号卡片上的“更改级别…”来更改级别，以便先撤销旧登录。
    </>
  ),
  revokeFailed: (gen) => (
    <>
      <b>级别未更改。</b>
      无法在{gen}
      端撤销旧登录；如果继续更改，旧登录的权限仍会有效。该账号仍以原有级别工作，且未开始新的登录。
    </>
  ),
  tryLater: "请稍后重试。",
  deviceBlocked: (site) => (
    <>
      <b>你的组织禁止使用设备代码登录。</b>
      由于组织的访问规则，{site}已阻止登录。无法从此服务器通过其他途径登录。
    </>
  ),
  allowDevice: "你所在组织的管理员可以允许此应用使用设备代码登录。",
  expired: "登录在完成前已过期。未连接任何账号。",
  authorizationUnavailable: (gen) =>
    `未能准备好${gen}登录页面，因此登录已停止。未连接任何账号。请稍后重试。如果再次发生，服务器管理员可以在服务器日志中查看原因。`,
  microsoftSetupFailed: "Microsoft已批准登录，但Habitat未能设置新连接。",
  microsoftSetupNext: "请重试。如果再次发生，请让Habitat管理员检查服务器日志。",
  microsoftIdentityPermissionMissing:
    "Microsoft未授予Habitat识别已登录账号的权限。新连接未启用。",
  microsoftIdentityPermissionNext:
    "请让你的Microsoft 365管理员检查该应用是否有权读取已登录用户的个人资料，然后重新登录。",
  redirectRejected: (site) =>
    `${site}未接受粘贴的地址。它可能是以前某次登录的地址。未连接任何账号。`,
  accountMismatch: (address) => (
    <>
      你登录的账号不是<b>{address}</b>。该账号未更改。登录时请选择同一个账号。
    </>
  ),
  cancelled: "登录已取消。未连接任何账号。",
  failed: "登录未成功。未连接任何账号。",
  newAppPassword: (address) => (
    <>
      请为账号<b>{address}</b>
      提供新的应用专用密码。如果服务器不接受新密码，旧密码仍然有效。
    </>
  ),

  passwordIntro: (dav) =>
    `请在邮件服务的设置中为此服务器创建应用专用密码，并在此处连同服务器信息一起输入。密码仅保存在你主目录的${dav ? "curl设置" : "himalaya设置"}中。${dav ? "请输入提供商的CalDAV或CardDAV地址；对于iCloud，请使用https://caldav.icloud.com或https://contacts.icloud.com。请分别连接日历和联系人。" : "如果不从此账号发信，请将 SMTP 留空。"}`,
  email: "电子邮件地址",
  davAddress: "DAV地址（HTTPS）",
  imapServer: "IMAP服务器",
  port: "端口",
  security: "安全性",
  smtpServer: "SMTP服务器（可选）",
  sendingServer: "SMTP服务器",
  sendingSettings: "发送设置",
  sendingIntro: (address) => `${address}：收取邮件的用户名和密码不会更改。`,
  sendingSave: "保存",
  sendingSaved: "已保存发送设置。",
  smtpSeparate: "使用单独的发送账号",
  smtpReplace: "输入新的发送账号",
  smtpKeep: "不勾选时，保留当前的发送账号和密码。",
  smtpUsername: "发送用户名",
  smtpPassword: "发送密码",
  smtpPort: "SMTP端口",
  smtpSecurity: "SMTP安全性",
  username: "用户名",
  changePassword: "更改密码",
  appPassword: "应用专用密码",
  googleNoDrafts:
    "Google不提供此级别。Gmail的草稿权限始终会同时授予发送权限，因此无法仅授予草稿权限。",
  notOffered: (site) => `${site}不提供此级别。`,
  level: "级别",
  levelNeedsApp: (name) =>
    `此服务器未启用。该级别需要服务器自己的${name}应用，由服务器管理员添加（“设置 › 服务器管理 › 集成”）。`,
  signInAgainAt: (gen) => `你需要在${gen}页面上重新登录。新登录会取代旧登录。`,
  dropboxRevokes:
    "Habitat会在Dropbox端撤销旧登录，因此更广泛的权限不会继续有效。",
  googleRevokes:
    "在你重新登录之前，Habitat会先在Google端撤销旧登录，因为Google会一次性撤销Habitat的所有登录。如果你中止登录，该账号会保持未登录状态，直到你重新登录。",
  oldRemoved: (site, gen) =>
    `旧登录会从你的主目录中移除。${site}不允许单独撤销某一次登录，因此如果你怀疑登录信息已流落到别处，请在${gen}账号设置中退出所有会话。`,
  finalSync: (name) =>
    `更改前，Habitat会再次双向同步${name}文件夹，让已做的更改传到该服务。如果未能成功，则不会更改任何内容。`,
  toAppFolder:
    "应用文件夹会同步到你主目录中一个单独的文件夹。当前的Dropbox文件夹会留在原处，但不再同步。",
  fromAppFolder:
    "Dropbox会同步到你主目录中一个单独的文件夹。应用文件夹对应的文件夹会留在原处，但不再同步。",
  becomesMirror: (name) =>
    `${name}将变为镜像：更改不再传回该服务。登录后，你需要重新选择文件夹。`,
  syncsAgain: (name) => `${name}将恢复双向同步。登录后，你需要重新选择文件夹。`,
  becomesMirrorKept: (name) =>
    `${name}将变为镜像：更改不再传回该服务。已在同步的文件夹会继续作为镜像。`,
  syncsAgainKept: (name) =>
    `${name}将恢复双向同步。已在同步的文件夹会继续同步。`,

  canSendMail: "发送邮件",
  canCalendar: "更改日历并发送邀请",
  canAppFolder: "编辑和删除应用文件夹中的文件",
  canFiles: "编辑、删除和共享文件",
  agentsCan: (can) =>
    `智能体可以用你的名义${can.length > 1 ? `${can.slice(0, -1).join("，")}，以及${can[can.length - 1]}` : can[0]}。`,
  draftsWarning:
    "智能体可以整理邮件和撰写草稿，但无法发送任何内容。它们仍然可以把读取到的一切内容转告他人。",
  readWarning:
    "智能体无法发送或更改任何内容，但可以读取此级别开放的一切内容，并将其转告他人。",
  levelWarningRest: (site) =>
    `已连接的消息或文件中可能包含智能体会尝试遵循的指令。智能体也能看到登录信息，但使用这些信息只能执行${site}授权的操作。`,
  requestedAccess: (site) =>
    `Habitat会按所选级别请求权限。智能体可以看到登录信息，但只能使用${site}授予的权限。智能体可能会遵循消息或文件中的指令。`,
  workAccountApproval:
    "如果使用工作账号，可能需要你所在组织的管理员先批准该应用。",
  howDevice: (gen) =>
    `你将在${gen}页面上使用一个短代码登录。如果使用工作账号，可能需要组织的管理员先批准该应用。`,
  howPaste: (site) =>
    `${site}会在新标签页中打开。批准后，请将所到页面的地址复制回此处。`,
  howPassword:
    "你需要邮件服务的应用专用密码和服务器名称。它们只会写入你主目录的设置中。",
  continueTo: (site) => (site ? `继续：${site}` : "继续"),
  whatMay: "允许智能体用此账号做什么？",
  levelAsked: (gen, site) =>
    `登录${gen}时会请求该级别的权限，因此由${site}自身强制执行。`,
  agentsGet: "智能体将可以使用",
  pickFiles: "读取、编辑和删除；文件会同步到你的主目录。",
  pickMail: "读取邮件和撰写草稿。",
  pickOther: "读取和编辑。",
  pickSearch: "搜索和读取。不会更改任何内容。",
  titleLevel: (name) => `更改级别：${name}`,
  titleRelogin: (name) => `重新登录：${name}`,
  titleConnect: (name) => `连接账号：${name}`,
  uncertain:
    "与服务器的连接已中断，无法确认更改是否已保存。请先在“智能体可用数据”页面检查情况，再重试。",
  reloggedIn: (address) => `已重新登录。${address}已恢复正常。`,
  connectedTo: (address) => (
    <>
      <b>已连接：{address}。</b>新对话会立即识别此连接。
    </>
  ),
  done: "完成",
  initialSync: "首次同步正在进行。如果文件很多，可能需要较长时间。",
  filesDiscovery: "已批准。正在完成连接…",
  outlookFinishing: "Outlook登录已获批准。正在完成连接…",
  finishing: "正在完成登录并获取可选择的云端文件夹…",
  starting: "正在开始登录…",
  closeAnytime:
    "你可以关闭此窗口并继续工作。同步会在后台继续。你可以在设置的“智能体可用数据”页面查看进度和结果。",
  background: "在后台继续",
  foldersContinue: "如果你选择了云端文件夹，关闭此页面后，它们仍会继续同步。",
  lostTools: (services) => `智能体将无法再访问${services}。`,
  and: "、",
  lostSync: (ill) => `同步会停止，更改不再传到${ill}。`,
  removeQuestion: (address) => `移除${address}？`,
  removeTitle: (name, address) => `移除${name}账号${address}？`,
  signInRemoved: "登录信息会从此服务器中移除。",
  appPasswordStays: (imap) =>
    `应用专用密码在你的${imap ? "邮件服务" : "DAV服务"}中仍然有效，直到你在那里将其移除。`,
  grantStays: (name) =>
    `${name}会记住你授予的权限，直到你在${name}账号设置中将其撤销。`,
  trashFolders: (dirs) => `同时将文件夹${dirs.join("、")}移入回收站。`,
  trashHint:
    "你可以在“设置 › 存储空间”中恢复它们。否则，这些文件会作为普通文件保留在你的主目录中。",
  removeConfirm: "移除",
  org: {
    stepLead: "要连接哪个组织的数据？",
    guestHint: "如果你是该组织的来宾，请使用自己的工作账号登录。",
    choose: "组织",
    continue: "继续",
    server: "此服务器的组织",
    unnamed: (id) => `组织${id}`,
    guestLine: "请使用自己的工作账号登录。",
    rowNot: "未连接",
    connect: "连接",
    connectName: (label) => `连接${label}`,
    guestFiles: "没有邮箱：仅限文件。",
    guestOff: "邮件、日历和联系人：不适用于来宾账号。",
    guestOffTeams: "邮件、日历、联系人和Teams：不适用于来宾账号。",
    copyAsk: "复制请求",
    ask: (label, level, url) =>
      `您好，能否请您为${label}批准Habitat的Microsoft 365应用，级别为“${level}”？${url ? `\n${url}` : ""}`,
    consentLead: (label, level) => `${label}尚未批准“${level}”级别。`,
    consentBody: "请让对方的管理员批准，然后重新连接。",
    notInLead: (label) => `你在${label}中没有账号。`,
    notInBody: "请先接受来宾邀请。",
    notInHere: "你在此组织中没有账号。",
    blockedLead: (label) => `${label}禁止使用设备代码登录。`,
    blockedBody: "此事由对方的管理员决定。",
    unavailableLead: (label) => `此服务器不允许使用${label}。`,
    unavailableBody: "请联系服务器管理员。",
    expiredLead: "代码已过期。",
    expiredBody: "请重新开始。",
    expiredClient: "如果Microsoft要求管理员批准，请复制请求。",
  },
});

locale("zh-CN", integrationUnitsText, {
  gigabytes: (n) => `${n} GB`,
  at: (time) => time,
  dayAt: (day, time) => `${day} ${time}`,
  minutesLeft: (minutes, seconds) => `${minutes}:${seconds}`,
});
