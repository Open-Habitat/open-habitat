import { formatNumber, locale } from "../../../i18n";
import { microsoftLevelsText } from "../../microsoftLevels";

const count = (n: number) => formatNumber(n);

// Entra's own labels stay in English: the administrator finds them on
// Entra's pages.
export default locale("zh-CN", microsoftLevelsText, {
  title: "Microsoft 365：各级别的应用",
  result: {
    own: "自己的组织",
    shared: "多个组织",
    both: "自己的组织 + 多个组织",
    level: (name, kind) => `${name}（${kind}）`,
    rowSaved: "已保存：",
    listed: (n) => `列表中有${count(n)}个组织`,
    approval: (names) =>
      `需要管理员批准：${names}。Habitat无法得知是否已经批准。`,
    approvalMany: (n) =>
      `需要${count(n)}个组织的管理员批准。Habitat无法得知是否已经批准。`,
    untested: "Habitat尚未尝试登录。",
    ownMissing: "组织列表中缺少你自己的组织。",
    resume: (level, step) =>
      `正在进行，未保存：${level}，${step}。选择“级别”可从同一处继续。`,
    cost: "试用时，“只读”就足够了。每个级别都是单独的应用，其他组织的管理员需要分别批准。你可以稍后添加级别。",
    picked: (n, kind) => `已选择，未保存：${count(n)}个级别，${kind}。`,
    costNow: (n, a) => `列表中有${count(n)}个其他组织：需要${count(a)}次批准。`,
    heading: (h) => <>当Entra的标题为{h}时，说明你位于正确的页面。</>,
    entraOnly: "Habitat在此步骤不会保存任何内容。请在Entra中进行更改。",
    clientLater: "只有在你保存应用时，Habitat才会存储该ID。",
    nameKnown:
      "该名称已在Habitat的组织列表中。Habitat既不会更改也看不到Entra中的名称。",
    nameNew:
      "保存时会将该名称添加到Habitat的组织列表。Habitat既不会更改也看不到Entra中的名称。",
    tenantsLead:
      "以下目录位于Habitat的组织列表中。Entra不会从Habitat获取这些目录。",
    directoryOf: (name) => `目录ID：${name}`,
    whenSaved: "保存时",
    savedNow: "当前已保存",
    stored: (level, kind) => `${level}，${kind}：已保存。`,
    willSave: (level, kind) => `Habitat将保存${level}，${kind}。`,
    willList: (name) => `${name}将添加到组织列表。`,
    willListUnnamed: "你的组织的名称将添加到组织列表。",
    onList: (name) => `${name}已在组织列表中。`,
    after: "保存后",
  },
  short: {
    full: "完全",
    nosend: "不可发送",
    drafts: "草稿",
    read: "只读",
  },
  app: {
    full: "Open Habitat – 完全",
    nosend: "Open Habitat – 不可发送",
    drafts: "Open Habitat – 草稿",
    read: "Open Habitat – 只读",
  },
  ability: "权限",
  services: {
    microsoft: {
      mail: "Outlook邮件",
      calendar: "Outlook日历",
      contacts: "联系人",
      files: "OneDrive和SharePoint",
      teams: "Teams聊天和频道",
    },
    google: {
      mail: "Gmail",
      calendar: "Google日历",
      contacts: "Google通讯录",
      files: "Google Drive",
    },
    dropbox: { mail: "", calendar: "", contacts: "", files: "Dropbox" },
  },
  reads: "读取",
  sees: "查看",
  organises: "整理和起草",
  sends: "发送",
  changesAndSends: "更改和发送",
  gmailWarn: "Gmail不区分更改权限和发送权限",
  editsEvents: "编辑日程",
  inviteAlways: "参与者一定会收到邀请",
  inviteMay: "可以向参与者发送邀请",
  edits: "编辑",
  editsShares: "编辑，并且可以共享",
  linkWarn: "如果组织允许，任何人都可能可以打开共享链接",
  shareWarn: "编辑权限包含共享权限",
  shares: "共享",
  yes: "是",
  no: "否",
  appFolderOnly: "仅限应用文件夹",
  whatLevelsAllow: "各级别允许的操作",
  hideLevels: "隐藏级别",
  offered: "可供选用",
  noCredentials: "没有凭据",
  levelsSet: (n, names) => `已设置${n}/4个级别：${names}`,
  fourLevels: "共四个级别。每个级别在Entra中都是单独的应用。",
  levelsOf: (names) => `级别：${names}`,
  partlyOffered: (n) => `${n}/4个级别可供选用`,
  createApps: "创建应用…",
  setMissing: "设置缺少的级别…",
  levels: "级别",
  saved: "已保存：",
  allSet: "四个级别都已有凭据。",
  tick: "勾选现在要设置的级别。系统会逐一引导你完成每个勾选的级别。",
  how: "每个级别在Entra中都是单独的应用。凭据保存到服务器后，该级别即设置完成，无需重复设置。",
  setMark: "已设置",
  setNow: "现在设置",
  begin: (n) => `开始：${n}个级别`,
  chooseLevel: "选择一个级别",
  cancel: "取消",
  done: "完成",
  close: "关闭",
  remove: "移除",
  removeOf: (level) => `移除“${level}”级别的凭据`,
  unusable: "凭据无效：",
  locked: "此服务器已关闭通过浏览器设置凭据的功能。",
  rail: "本次设置中的应用",
  railItem: (i, app, saved) => `${i}. ${app}${saved ? "，已保存" : ""}`,
  items: (n) => `${n}项`,
  skipped: (names) => `不在本次设置中：${names}`,
  skippedShort: (n) => `跳过${n}个`,
  stepOf: (n, of) => `第${n}/${of}步`,
  steps: ["注册应用", "公共客户端", "权限", "同意授权和凭据"],
  stepperLabel: (title) => `${title}：各项内容`,
  back: "返回",
  save: "保存",
  saveNext: "保存并继续",
  saveNextTo: (level) => `保存并继续：${level}`,
  nextStep: "下一步",
  nextStepTo: (title) => `下一步：${title}`,
  next: "下一项",
  nextTo: (name) => `下一项：${name}`,
  saving: "正在保存…",
  haveApp: "我已有应用",
  copy: (label) => `复制${label}`,
  openList: (name) => `打开${name}`,
  doneWhen: (rest) => (
    <>
      <strong>完成标志：</strong>
      {rest}
    </>
  ),
  alt: {
    allowedTenants: "Entra：允许所有租户，或列出要允许的租户。",
    register: "Entra：Register an application",
    list: "Entra：App registrations，All applications",
    overview: "Entra：应用的Overview",
    auth: "Entra：应用的Authentication (Preview)",
    perms: "Entra：应用的API permissions",
  },
  doneItem: "完成",
  permissionsName: (n) => `权限（${n}）`,
  pickFirst: (button) => <>在列表上方选择{button}。</>,
  pickAgain: (list, button) => (
    <>
      返回列表{list}，然后选择{button}。
    </>
  ),
  roleDeveloper: "至少需要Application Developer角色。",
  roleAdmin:
    "需要Cloud Application Administrator、Application Administrator或Privileged Role Administrator角色。",
  typeName: "输入名称",
  ownApp:
    "每个级别都是单独的应用，因为Microsoft始终会将该应用已获授予的全部权限赋予每次登录。",
  chooseIfNot: "如果尚未选择，请选择",
  singleTenant: "Single tenant only - <组织>",
  orgMasked: "<组织>是你的组织的名称；图片中已将其遮盖。",
  leaveEmpty: (field) => <>将{field}留空。地址会在下一步添加。</>,
  pickBottom: (button) => <>在页面底部选择{button}。</>,
  appOpens: (app) => (
    <>Entra会打开应用{app}：标题为其名称，左侧为该应用自己的菜单。</>
  ),
  fromMenu: (item) => <>在应用的左侧菜单中选择{item}。</>,
  addRedirect: (add, kind, configure) => (
    <>
      选择{add}，再选择{kind}。勾选此地址并选择{configure}。
      如果预览中没有此平台，请使用<b>Authentication › Add a platform</b>。
    </>
  ),
  permissionsPage: (item) => (
    <>
      在<b>App registrations</b>中打开{item}。要限制登录，请在
      <b>Enterprise applications › Properties</b>中为同一个应用设置
      <b>Assignment required?</b>。
    </>
  ),
  publicFlows: (tab, field, enabled, save) => (
    <>
      选择{tab}标签页。在{field}下选择{enabled}，然后选择{save}。
    </>
  ),
  publicDone: (uris, settings, flows) => (
    <>
      {uris}标签页显示此地址，且{settings}标签页显示{flows}。
    </>
  ),
  addPermission: (add, graph, kind) => (
    <>
      选择{add}，然后依次选择{graph}和{kind}。
    </>
  ),
  oneByOne: (search, add) => (
    <>
      {search}搜索一次只能查找一项：请复制、粘贴并勾选。最后选择{add}。
    </>
  ),
  permCount: (n) => `${n}项权限 · 表格中已有User.Read`,
  teamsExisting:
    "如果应用是在支持Teams消息之前创建的，请为其添加Chat.Read和ChannelMessage.Read.All（“完全”级别还需添加ChatMessage.Send和ChannelMessage.Send），然后重新授予权限。之后，Teams会出现在用户的卡片上，无需重新登录。",
  teamsSends: "发送消息",
  groupRow: (graph) => <>分组行显示{graph}。</>,
  grant: (grant, yes) => (
    <>
      在同一页面上选择{grant}，然后选择{yes}。
    </>
  ),
  granted: (granted) => <>Status列的每一行都显示{granted}。</>,
  grantFor: "Grant admin consent for <组织>",
  grantedFor: "Granted for <组织>",
  copyClient: (overview, client) => (
    <>
      在左侧菜单中选择{overview}，复制{client}并粘贴到此处。
    </>
  ),
  copyTenant: (tenant) => (
    <>复制{tenant}并粘贴到此处。四个级别都使用同一个值，因此不会再次询问。</>
  ),
  knownTenant: (tenant, level) => (
    <>
      四个级别的{tenant}都相同。它已随“{level}”级别保存，因此无需复制。
    </>
  ),
  noSecret: "此应用不需要客户端密码或证书。",
  opening: "正在打开…",
  consentReturn:
    "如果 Microsoft 尚未验证此应用的发布者身份，可能会显示“Unverified”。批准前，请将链接中的 client_id 与 Entra 中的应用程序(客户端) ID 进行核对，或通过其他渠道向站点管理员确认该 ID。如果 ID 或请求的权限与所选访问级别不符，请勿批准。批准后，Microsoft 的 nativeclient 页面可能会显示网络钓鱼警告和“This is not the right page”。这是此重定向的正常表现。请关闭页面，不要分享其地址。",
  ifNoRole: "如果你没有该角色，请将同意授权链接发送给拥有该角色的人。",
  linkFills: "粘贴凭据后，链接会自动填写完整。",
  consentLink: "同意授权链接",
  sameClient: (app) =>
    `此ID与应用${app}的ID相同。每个级别都有自己的应用和自己的ID。`,
  kindLabel: "哪些账号可以连接",
  kindOwn: "仅限自己的组织",
  kindShared: "多个组织",
  kindOwnNote: "这些应用仅供你自己的组织的账号使用。",
  kindSharedNote:
    "“组织”列表中各组织的管理员批准后，这些应用也可供这些组织使用。与你自己的组织的应用一样，它们在你自己的Entra中创建。",
  convertLabel: (names) => `你自己的组织的应用（${names}）`,
  convertYes: "将其转换为多组织应用",
  convertYesNote:
    "应用和ID保持不变，因此现有连接会继续有效，无需重新登录。可以批准和使用该应用的范围会扩大。",
  convertNo: "创建新应用",
  convertNoNote: "现有应用继续仅供你自己的组织使用。",
  convertSteps: ["转换应用", "保存"],
  sharedApp: (app, org) => `${app} (${org})`,
  orgUnknown: "<你的组织的名称>",
  publisherItem: "名称和发布者",
  publisherAct:
    "其他组织的管理员批准应用时，会看到应用的名称和发布者。名称应说明由谁运营该服务。",
  orgField: "你的组织的名称",
  orgHint:
    "将用于应用名称，并作为你自己的组织的名称添加到组织列表。此服务器的用户可以看到。",
  errOrg: "请输入组织的名称（最多64个字符）。",
  renameAct: (branding, name) => (
    <>
      你可以在应用菜单的{branding}中，通过{name}更改名称：
    </>
  ),
  unverified:
    "如果发布者未经验证（unverified），请将“组织”中的同意授权链接发送给其他每个组织的管理员。他们必须批准其组织将使用的每个应用。你自己的组织的批准对其他组织无效。即使发布者已经过验证，部分权限仍需要管理员同意。",
  chooseMulti: "打开菜单并选择",
  multiTenant: "Multiple Entra ID tenants",
  multiNote:
    "不要选择包含个人Microsoft账号的选项。在旧版界面中，对应的选项是Accounts in any organizational directory。",
  findApp: "使用应用的ID在列表中搜索，然后打开该应用。",
  convertAccounts: (auth, tab, multi) => (
    <>
      在应用的左侧菜单中选择{auth}，再选择{tab}标签页。选择{multi}。
    </>
  ),
  tenantsIllustration: "示意图中的租户均为虚构。",
  allowedTenantsItem: "允许的租户",
  restrictTenants: (only, manage) => (
    <>
      如果已选择{only}，或者你的组织的政策要求进行限制，请使用该选项。打开
      {manage}
      并至少添加一个租户ID。请包括将使用此应用的其他组织。如果只在自己的组织中试用，可以添加你自己的租户。
    </>
  ),
  allowAllTenants: (all) => (
    <>
      只有在你确实打算允许所有租户，并且你的组织的政策许可时，才选择{all}
      。不要仅仅为了能够保存而取消限制。
    </>
  ),
  noTenantChoice:
    "如果旧版Entra界面没有显示此选项，且政策不要求限制，请继续。Habitat的“组织”列表是独立的：添加组织时，请根据需要同时更新该列表，以及Entra中该组织将使用的每个应用的允许租户。",
  saveAudience: (save) => (
    <>如果限制访问，列表为空时无法保存。然后选择{save}。</>
  ),
  cannotSee:
    "此页面无法查看Entra，也不知道更改是否已完成。来自其他组织的首次登录会表明结果。",
  uriConflict:
    "如果Entra无法保存，请先检查账号类型和允许的租户。如果Entra提示Application ID URI不唯一，你可以改为创建新应用。",
  confirmAudience: (multi) => (
    <>
      Entra已保存账号类型{multi}
      ，并且在提供该选项的情况下，也已保存你想要的租户限制。请在Entra中检查这两项。
    </>
  ),
  idsItem: "凭据",
  sameIds:
    "多组织应用使用相同的ID保存。你自己的组织的连接会继续有效，无需重新登录。",
  widens:
    "Entra的租户限制决定了哪些其他组织可以批准和使用该应用。如果允许所有租户，Entra就不会按租户进行限制。Habitat仅为其列表中的组织提供服务，但该列表不能代替Entra的限制。",
  notListed: (reason) =>
    `应用已保存，但你自己的组织未添加到组织列表。${reason}选择“保存”可重试。`,
  listUncertain: "响应在传输途中丢失，因此无法确认你的组织是否已添加到列表。",
});
