import { locale } from "../../../i18n";
import { serverIntegrationsText } from "../../serverIntegrations";

const em = (text: string) => <em>{text}</em>;

export default locale("zh-CN", serverIntegrationsText, {
  dropboxLimit: "开发模式：连接人数达到50人后，请在两周内申请转为生产模式。",
  offered: "已提供",
  notOffered: "未提供",
  ruled: "未提供 · 本站规则",
  openRule: "打开规则",
  toolMissing: (tools) =>
    tools ? `未提供 · 缺少${tools}` : "未提供 · 缺少工具",
  waiting: "正在等待服务器",
  uncertain: "状态不确定",
  unknown: "状态未知",
  invalidAudience: (tenant) =>
    `可登录的受众设为${tenant}，但应用现在只面向单个组织。请填写该组织的Directory (tenant) ID。`,
  invalidTenant: "Directory (tenant) ID缺失或格式不正确。",
  invalidClient: "client id缺失或格式不正确。",
  invalidValues: "写入服务器的值格式不正确。",
  setOnServer: "在服务器上设置",
  setOnServerOn: (day) => `${day}在服务器上设置`,
  githubId: (id) => `GitHub ID ${id}`,
  copy: (label) => `复制${label}`,
  openPage: "打开页面",
  apis: "API",
  chooseProject: "选择组织的Google Cloud项目，并启用：",
  enableInGoogle: "在Google Cloud中启用",
  audience: "受众",
  internal:
    "选择Internal需要Google Workspace。只有该组织的账号可以连接，无需经过Google验证。",
  scopes: "权限",
  scopesLabel: "权限",
  client: "客户端和凭据",
  inGoogle: "在Google Cloud中",
  selected: "已选择",
  agentClient:
    "只有智能体使用此客户端。此选项不会授予额外权限，但Google的部分MCP服务只接受标记为智能体的客户端。",
  noRedirect: (address) => <>没有重定向地址。服务器使用地址{address}。</>,
  chooseFinally: (button) => <>最后选择{em(button)}。</>,
  googleShows: (window) => <>Google会显示{em(window)}窗口：</>,
  chooseAppTab: (tab) => <>选择应用，然后选择{em(tab)}标签页。</>,
  create: "创建应用",
  openDropbox: "打开Dropbox App Console",
  appFolder:
    "在此级别，用户只同步应用自己的文件夹（Apps/<应用名称>）。智能体看不到Dropbox中的其他内容。",
  fullDropbox: "用户会同步整个Dropbox，因此仅选择App folder是不够的。",
  dropboxNameFolder: "Open Habitat <组织> 应用文件夹",
  dropboxName: "Open Habitat <组织>",
  uniqueName: (button) => (
    <>名称必须唯一，且不能包含“Dropbox”一词。选择{em(button)}。</>
  ),
  dropboxOwner: "应用归创建它的账号所有。请使用组织共用的Dropbox账号。",
  dropboxScopes: (button) => (
    <>
      account_info.read已经选好。可用浏览器的查找功能（Ctrl+F或⌘F）找到其他权限。最后选择
      {em(button)}。
    </>
  ),
  laterChange: "以后的更改不适用于已连接的账号。",
  settingsStep: "设置和凭据",
  inDropbox: "在Dropbox App Console中",
  exactAddress: (button) => (
    <>选择{em(button)}。地址必须与此完全一致，包括斜杠。</>
  ),
  additionalUsers:
    "新应用处于开发模式（Development），如果不进行此操作，只有应用的所有者可以连接。",
  sameSettings: "在同一Settings页面的上方：",
  chooseClient: (client) => <>选择客户端{em(client)}。</>,
  newSecret: "Google不会再次显示旧密钥。请为客户端添加新密钥，并从窗口中复制。",
  levelOf: (provider, level) => `${provider}，级别：${level}`,
  sharedLevelOf: (provider, level) => `${provider}，级别：${level}，多组织应用`,
  haveClient: "我已有客户端",
  haveApp: "我已有应用",
  newSecretTitle: "新密钥",
  credentials: "凭据",
  replaceEffect:
    "在你从Google中删除旧密钥之前，已连接的账号会继续使用它。删除后，这些账号必须重新登录。",
  secretOnce: "Google只在此窗口中显示密钥。请先粘贴密钥，再关闭窗口。",
  setupTitle: (section, replace) =>
    `${section}：${replace ? "更换凭据" : "设置凭据"}`,
  stepOf: (n, total) => `第${n}步，共${total}步`,
  here: "填写到这里",
  back: "返回",
  cancel: "取消",
  savingWait: "正在等待服务器…",
  save: "保存",
  next: "下一步",
  removeLevelTitle: (section) => `要移除此级别的凭据（${section}）吗？`,
  levelGone: "连接时将无法再选择此级别。",
  levelRelogin: "以此级别连接的账号将无法重新登录。",
  sharedGone: "适用于列表中所有没有为此级别设置自有应用的组织。",
  removeCredentials: "移除凭据",
  removeTitle: (provider) => `要移除${provider}的凭据吗？`,
  noNew: "将无法连接新账号。",
  noRelogin: "已连接的账号将无法重新登录。",
  syncStops: "已连接账号的同步会停止。",
  stepHidden: "入门设置中的这一步会隐藏。",
  otherLater: "移除后可以设置另一个应用。",
  fixTitle: (provider, tools) => `${provider}：缺少${tools || "工具"}`,
  runOnServer: "在服务器上运行：",
  command: "命令",
  close: "关闭",
  service: "服务",
  state: "状态",
  connectNote: "每个人在“设置 › 智能体可用数据”中自行连接已提供的服务。",
  setupOff: "服务器设置已关闭通过浏览器设置凭据的功能。",
  onboardingStep: (provider, hidden) =>
    hidden
      ? `尚不可用：在服务就绪之前，用户的入门设置中会隐藏${provider}这一步。打开入门设置。`
      : `可用：用户在“设置 › 智能体可用数据”中自行连接${provider}，它也会作为一个步骤显示在用户的入门设置中。打开入门设置。`,
  inOnboardingHidden: "不可用 · 步骤已隐藏",
  inOnboarding: "可用",
  invalid: "凭据无效：",
  refresh: "刷新",
  fix: "修复…",
  setCredentials: "设置凭据…",
  credentialsOf: (name) => `${name}：凭据`,
  credentialsMenu: "凭据",
  enableApis: "在Google Cloud中启用API",
  replaceCredentials: "更换凭据…",
  setupDisabled: "已关闭通过浏览器设置的功能",
  removeCredentialsMenu: "移除凭据…",
  level: (level) => `级别：${level}`,
  notInUse: "未使用",
  errors: {
    googleId: "请检查Client ID：它应以.apps.googleusercontent.com结尾。",
    googleSecret: "请检查Client secret。",
    dropboxKey: "请检查App key。",
    dropboxSecret: "请检查App secret。",
    microsoftClient: "请检查Application (client) ID：格式为8-4-4-4-12。",
    microsoftTenant: "请检查Directory (tenant) ID：格式为8-4-4-4-12。",
    sameGoogle: "此内容与Client ID相同。",
    sameMicrosoft: "此内容与client id相同。",
    sameDropbox: "此内容与App key相同。",
  },
  refusals: {
    browser_setup_disabled: "服务器设置已关闭通过浏览器设置凭据的功能。",
    host_busy: "服务器正在维护。没有更改任何内容；请稍后重试。",
    integrations_file_invalid:
      "服务器的集成配置文件需要通过命令行维护。没有更改任何内容。",
    login: "登录会话已结束。请重新登录。",
    admin_required: "只有管理员可以设置凭据。",
    invalid_request: "服务器不接受这些凭据。请检查各个字段。",
    integration_tenants_full:
      "列表中已有32个组织，无法再添加。没有更改任何内容。",
  },
  refused: "服务器没有进行更改。",
  sessionEnded: "登录会话已结束。请重新登录。",
  loadFailed: "无法加载集成设置。",
  reload: "重新加载",
  loading: "正在加载集成…",
  refreshFailed: "未能刷新信息。",
  catalogFailed: "无法读取服务的状态。",
});
