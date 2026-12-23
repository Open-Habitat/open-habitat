import { locale } from "../../../i18n";
import { clonePageText } from "../../clonePage";

export default locale("zh-CN", clonePageText, {
  private: "私有",
  archived: "已归档",
  empty: "空",
  sizeUnknown: "大小未知",
  large: "大型",
  hiddenByTime: (n) => `${n}个在所选时间段内没有更新`,
  searchLabel: "搜索代码仓库",
  searchPlaceholder: "按名称搜索，或输入所有者/仓库名",
  updated: "更新时间",
  loading: "正在从GitHub获取代码仓库…",
  listFailed:
    "无法从GitHub获取代码仓库列表。你仍可以按“所有者/仓库名”的格式输入代码仓库名称。",
  lookupLabel: "GitHub查找",
  fromGitHub: "来自GitHub",
  selected: "✓ 已选择",
  unchecked: "未检查",
  searching: "正在GitHub中查找…",
  notFound: "该代码仓库不存在，或者你没有访问权限。",
  lookupFailed: "无法从GitHub读取该代码仓库。",
  results: "搜索结果",
  noHits: (query, hidden) => (
    <>
      {hidden ? "在所选时间段内" : ""}没有与{query}匹配的结果。
      {hidden ? `已隐藏${hidden}个更早的匹配结果。` : ""}
      输入“所有者/仓库名”，即可在GitHub上查找。
    </>
  ),
  recent: "最近更新",
  kinds: {
    Omat: "你的",
    Organisaatio: "组织",
    Ryhmä: "群组",
    Aliryhmä: "子群组",
    Yhteistyö: "协作",
  },
  showLess: "收起",
  showAll: (n) => `显示全部${n}个`,
  truncated:
    "列表最多显示一千个代码仓库。对于其他代码仓库，请按“所有者/仓库名”的格式输入名称。",
  cloning: "克隆方式",
  full: "完整历史",
  fullAbout: (size) => `约${size}。`,
  fullText: "立即将文件的所有版本保存到磁盘。",
  blobless: "轻量克隆",
  bloblessText: (filter, log, blame) => (
    <>
      包含所有提交，但仅在需要时才从GitHub获取旧的文件版本（{filter}
      ）。更快、更小；{log}和{blame}需要网络连接。
    </>
  ),
  push: {
    yes: "可用",
    no: "不可用：令牌缺少write_repository权限",
    unknown: "未知",
    expired: "不可用：令牌已过期",
  },
  details: "代码仓库详情",
  choose: "选择一个代码仓库，在克隆前查看其详情。",
  allRepos: "所有代码仓库",
  source: "来源",
  group: "群组",
  visibility: "可见性",
  internal: "内部：所有已登录该服务器的用户",
  public: "公开",
  state: "状态",
  archivedIn: (gitlab) => `已归档：在${gitlab ? "GitLab" : "Gitea"}上为只读`,
  defaultBranch: "默认分支",
  noBranch: "没有分支",
  lastActivity: "最近活动",
  lastPush: "最近推送",
  size: "大小",
  unknown: "未知",
  gitlabSizeRole: "GitLab仅向Reporter或更高角色提供大小信息",
  gitlabSize: "GitLab报告的大小",
  giteaSize: "Gitea报告的大小",
  githubSize: "GitHub对压缩后历史大小的估算",
  pushLabel: "推送",
  target: "目标位置",
  free: "可用空间",
  sharedDisk: "位于服务器的共享磁盘上",
  ofQuota: (size) => `配额共${size}`,
  alreadyWorkspace: (path) => <>该代码仓库已是工作区{path}。</>,
  openWorkspace: "打开工作区",
  takenUnknown: (path) => (
    <>
      目录{path}
      已存在，并且无法从其origin判断它是否就是此代码仓库（例如使用SSH地址时）。不会克隆到该目录。请从工作区列表中打开它，或者先将其重命名或移除。
    </>
  ),
  taken: (path) => (
    <>
      目录{path}
      已存在，因此无法将此代码仓库克隆到该位置。请先重命名或移除现有工作区。
    </>
  ),
  jobShown: "此代码仓库的克隆进度显示在页面顶部。",
  bigTitle: "大型代码仓库。",
  big: (size, percent) =>
    `完整克隆约占用${size}${percent === undefined ? "" : `，即可用空间的${percent}%`}，根据网络连接情况，获取过程可能需要数十分钟。`,
  clone: "克隆为工作区",
  viaGitLab:
    "使用此GitLab连接的令牌进行克隆。即使你离开此页面，克隆也会在服务器上继续进行。",
  viaGitea:
    "使用此Gitea连接的令牌进行克隆。即使你离开此页面，克隆也会在服务器上继续进行。",
  viaGitHub:
    "使用你的GitHub凭据进行克隆。即使你离开此页面，克隆也会在服务器上继续进行。",
  reasons: {
    native_failure: "Git中止了克隆，例如因为服务器关闭了连接。",
    auth_refused:
      "服务器未接受Git的登录。令牌可能已过期或被撤销，或者群组可能要求有效的SSO会话：请在浏览器中通过该群组的单点登录进行登录，然后重试。",
    deadline_exceeded: "克隆未能在45分钟内完成。",
    verification_failed: "Git已完成，但无法验证克隆结果（例如代码仓库为空）。",
    destination_exists: "克隆期间，目标目录已被创建。",
    source_unavailable: "无法从GitHub读取该代码仓库。",
    daemon_stopping: "服务器在克隆过程中停止运行。",
    cancelled: "克隆已取消。",
  },
  progressOf: (name) => `${name}的克隆进度`,
  continuesOnServer:
    "即使你离开此页面或关闭浏览器，克隆也会在服务器上继续进行。",
  cancelQuestion: (received) =>
    `要取消吗？${received ? `已接收的${received}将被删除` : "尚未接收任何数据"}，磁盘上不会留下未完成的内容。`,
  continueClone: "继续克隆",
  cancel: "取消",
  done: (dest) => <>完成。代码仓库已克隆到{dest}。</>,
  close: "关闭",
  waitingList: "正在等待工作区列表…",
  cancelled: "克隆已取消",
  failed: "克隆失败",
  failureDetail: (reason, directory) =>
    reason ? `${reason}${directory}` : directory,
  kept: (dest) => `目录${dest}仍留在磁盘上。`,
  removed:
    "未完成的目录已移除，因此磁盘上没有留下任何内容，重新尝试时将从头开始。",
  dismiss: "关闭通知",
  retry: "重试",
  queued: "正在排队。上一个克隆完成后开始。",
  notStarted: "克隆未开始",
  nothingWritten: "未向磁盘写入任何内容。",
  unqueue: "从队列中移除",
  interrupted: "克隆已中断",
  interruptedText: (dest, git, size) => (
    <>
      目录{dest}中有未完成的{git}（{size}
      ），其中没有任何提交或文件，例如因为服务器在克隆过程中重启。Git无法继续已中断的克隆，因此重新尝试时将从头开始。
    </>
  ),
  newAttempt: "重新尝试",
  removePartial: (size) => `移除未完成的克隆（${size}）`,
  restart: "从头开始",
  cloneOf: (name) => `克隆${name}`,
  modeBlobless: "轻量克隆",
  modeFull: "完整历史",
  modePartial: "未完成",
  railLabel: (items) => `克隆：${items}`,
  routeQueued: "排队中",
  routePresent: "之前已获取",
  routeDone: "已完成",
  routeFailed: "失败",
  onboardingLabel: "获取代码仓库",
  fetchOf: (name) => `获取代码仓库${name}`,
  problemsTitle: (n) =>
    n === 1 ? "获取代码仓库失败" : `${n}个代码仓库获取失败`,
  fetchInterrupted:
    "获取已中断，未完成的目录仍留在磁盘上。你可以稍后在克隆页面继续获取或将其移除。",
  fetchFailed: "获取未成功。",
  leftNothing: "磁盘上没有留下任何内容。",
  leftDirectory: "该目录仍留在磁盘上；请稍后在克隆页面进行检查。",
  othersBackground:
    "其他代码仓库正在后台获取。获取完成的代码仓库会显示为工作区。",
});
