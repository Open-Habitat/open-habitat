import { locale } from "../../../i18n";
import { googleGuideText } from "../../googleGuide";

const em = (text: string) => <em>{text}</em>;

export default locale("zh-CN", googleGuideText, {
  audienceTitle: "Google：哪些账号可以连接",
  stepAudience: "允许的账号",
  stepBrand: "名称和隐私",
  stepBrandOrg: "应用名称",
  stepPublish: "发布",
  stepWorkspace: "工作账号",
  stepReady: "试用",
  question: "哪些Google账号可以连接到此服务器？",
  org: {
    name: "仅限组织账号",
    body: "仅限你所在组织的Google Workspace账号。没有Google警告，也没有用户数量上限。",
  },
  personal: {
    name: "也允许个人账号",
    body: "任何Google账号，包括Gmail账号。不需要Workspace，但需要公开的隐私政策和你自己的域名。Google会显示应用未经验证的警告。每个项目在整个存续期间最多允许100个新用户。工作账号的管理员可以阻止访问。",
  },
  smallGroup: "适合家庭或小公司等人数不多、彼此认识的群体，不适合公共服务。",
  notStored:
    "你的选择仅用于调整这些步骤。Habitat不会保存它，也不会更改Google的设置。",
  chooseFirst: "请先选择哪些账号可以连接。",
  existingNote: "凭据已设置。Habitat无法看到在Google中的选择。",
  checkInGoogle: "在Google中检查受众设置",
  keepConnections: "本指南不会更改凭据、连接或访问权限级别。",
  orgAlready: "如果Audience页面显示Internal，则无需更改任何内容。",
  apisPersonal: "选择一个仅用于此服务器的Google Cloud项目，并启用：",
  ownProject: "测试服务器请使用单独的项目：用户数量上限按项目计算。",
  external:
    "External允许任何Google账号。对于这类小规模使用，Google不要求验证，但会显示警告。",
  supportEmail: "<管理联系邮箱>",
  supportNote: "你自己账号的邮箱地址，或你管理的群组地址。用户会看到它。",
  homepage: "https://<你的域名>/",
  privacy: "https://<你的域名>/privacy",
  terms: "https://<你的域名>/terms",
  domain: "<你的域名>",
  domainNote:
    "域名必须归你所有。Google会在Search Console中检查所有权。不能使用localhost。",
  privacyNote:
    "即使从不将应用提交给Google验证，也需要隐私政策。请说明智能体会读取什么、数据存储在哪里，以及会传给谁，例如语言模型提供商。Habitat不会检查这些内容；这由你负责。",
  termsNote: "对于是否必须提供服务条款，Google的指南说法不一。建议提供。",
  previewTitle: "用户在授权之前看到的内容",
  previewNote:
    "Google英文界面中的路径是Advanced › Go to … (unsafe)。其他语言中的措辞，以及“…”处显示哪个名称，均未经确认。品牌通过验证之前，Google不会显示应用名称或徽标。",
  restricted:
    "gmail.modify和drive属于Google的受限权限范围，日历和通讯录属于敏感权限范围。因此，警告和用户数量上限适用于此应用。改用更小的权限范围也无法消除这些限制。",
  makeExternal: (button) => (
    <>如果User type显示Internal，请先选择{em(button)}。</>
  ),
  publishWhere: "Publishing status显示什么？",
  testingWarn:
    "在Testing状态下，只有添加到Test users的用户（最多100人）可以连接，且连接会在7天后过期。",
  publishNow: (button) => <>选择{em(button)}并确认。</>,
  productionOk: "已发布。这不代表已通过Google验证：用户仍会看到警告。",
  capTitle: "用户数量上限",
  cap: "项目整个存续期间最多100个新用户。移除连接或更换客户端不会重置此上限。",
  capWhere: "在此查看已使用的数量。",
  noVerification: "这种用途无需申请验证（verification）。",
  publishInGoogle: "发布在Google中进行。在Habitat中保存凭据不会发布任何内容。",
  workspaceLead:
    "如果用户的工作组织阻止了此应用，跳过警告也无济于事。该组织的管理员可以信任此应用。请向其发送：",
  workspaceMsgTitle: "给管理员的消息",
  workspaceMsg: (id) =>
    `你好！你所在组织的一位用户想将其工作账号连接到我运行的Open Habitat服务器，但组织阻止了该应用。如果你同意，可以按以下步骤信任它：\n\nAdmin console › Security › Access and data control › API controls › Manage App Access › Configure new app\n使用此Client ID搜索：${id}\n选择组织或部门 › Trusted › Finish。\n\n更改最多可能需要24小时才能生效。`,
  workspaceRole: "需要在该组织的Admin console中具有Service Settings管理权限。",
  trustedNote:
    "Trusted仅适用于该组织。它不代表已通过Google验证，也不会改变个人账号的任何情况。",
  trustedWarning:
    "该组织的用户很可能不会再看到警告，但Google没有对此作出明确说明。",
  workspaceLater: "只有在有人反映Google阻止连接时，才需要执行此步骤。",
  savedNote: "凭据已保存。但这还不能说明登录可以正常使用。",
  readyPersonal: [
    "在“设置 › 智能体可用数据 › Google”中连接一个个人Gmail账号。",
    "Google会显示警告。请继续：Advanced › Go to … (unsafe)。",
    "分别试用“完全”和“只读”两种级别。它们使用同一个客户端。",
    "让智能体读取最新的一封邮件。",
  ],
  readyOrg: [
    "在“设置 › 智能体可用数据 › Google”中连接一个组织账号。",
    "让智能体读取最新的一封邮件。",
  ],
  migrationNote:
    "Google的指南没有承诺，在Internal状态下授权的连接会在更改后继续有效。它们很可能仍可使用，但请进行检查。",
  readyExisting: [
    "让智能体用更改之前已连接的账号读取Gmail。",
    "连接一个新的个人Gmail账号。Google会显示警告；请通过Advanced继续。",
    "如果旧连接失效，由用户在“智能体可用数据”中重新连接。不要创建新客户端，也不要断开所有连接。",
    "在Testing状态下授权的连接仍会过期：请在发布后重新连接。",
  ],
  unconfirmed: "未经确认",
  placeholder: "示意图，并非Google的真实界面。真实截图将在以后提供。",
  alt: {
    warning: "Google未验证应用警告示意图",
    warningOpen: "展开Advanced后的Google警告示意图",
    audience: "Google Auth platform的Audience页面示意图",
  },
  copied: "已复制",
  done: "完成",
  audienceMenu: "允许哪些账号…",
});
