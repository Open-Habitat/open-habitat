import { locale } from "../../../i18n";
import { microsoftOrganisationsText } from "../../microsoftOrganisations";

export default locale("zh-CN", microsoftOrganisationsText, {
  orgsButton: "组织",
  orgsName: (n, names) => `组织，${n}个：${names}`,
  levelsName: (set, missing) =>
    missing ? `级别，${set}。请设置缺少的级别。` : `级别，${set}`,
  dialogTitle: "Microsoft 365：组织",
  own: "自己的组织",
  ownUnnamed: "你的组织",
  stateOwn: "你创建应用时已批准",
  stateUnknown: "服务器无法查看批准状态",
  consentOpen: "批准",
  consentOf: (label) => `批准：${label}`,
  removeOf: (label) => `移除${label}`,
  addOrg: "添加组织",
  done: "完成",
  back: "返回",
  cancel: "取消",
  more: "更多信息",
  lessMore: "隐藏更多信息",
  moreList: [
    "这些组织的成员可以连接Microsoft 365。组织名称对此服务器上的所有人可见。",
    "此列表并非安全边界：应用是共享的，个人的智能体也可以绕过Habitat登录。客户数据的访问范围由客户自己的Entra限制（Assignment required、撤销批准或移除来宾账号）。",
  ],
  noShared:
    "只有设置了多组织应用（“级别 › 多个组织”）后，其他组织的成员才能连接。",
  listInvalid:
    "服务器的组织列表无效，因此共享应用目前不为任何组织提供服务。只能在服务器上修复此问题。",
  setupOff: "服务器设置已禁止通过浏览器更改组织。",
  addTitle: "添加组织",
  labelField: "名称",
  labelHint: "对此服务器的用户可见。",
  tenantField: "Tenant ID",
  errLabel: "请输入名称。",
  errTenant: "请输入Tenant ID（GUID）。",
  errDuplicate: (label) => `已在列表中：${label}。`,
  limitShort: "限制客户数据访问的是客户自己的Entra，而不是此列表。",
  moreAdd: [
    "可在客户的Entra admin center中找到Tenant ID：Overview › Tenant ID。",
    "此列表仅控制通过Habitat的访问途径。这些应用由所有组织共享，个人的智能体或命令行可以绕过Habitat使用其登录信息。",
  ],
  addSave: "添加",
  added: (label) => `已添加${label}。`,
  consentTitle: (label) => `批准：${label}`,
  consentLead: "将此消息发送给客户的管理员。",
  consentOwn: "你创建应用时，自己的组织已批准这些应用。",
  consentNone: "此组织还没有应用，因此没有需要批准的内容。",
  publisherUnknown: "<你的组织名称>",
  messageLabel: "给客户管理员的消息",
  messageCopy: "复制消息",
  teamsBox: "同时请求读取Teams消息的权限",
  teamsBoxHint:
    "如果不选，链接中将不包含Teams消息权限：邮件和文件可用，Teams不可用。",
  linksTitle: "仅链接",
  linkCopy: (level) => `复制“${level}”级别的链接`,
  copied: "已复制。",
  moreConsent: [
    "服务器无法查看组织是否已批准，首次登录时才能知道；如果尚未批准，登录者会看到一条消息和批准链接。",
    "可以不批准其中的某些级别。",
    "当应用新增权限（例如Teams消息）时，每个组织都必须重新批准，包括你自己的组织。在此之前，连接会继续以原有权限工作。",
  ],
  message: (p) =>
    [
      "您好：",
      "",
      `我们希望${p.org}批准一款应用。我们的成员使用该应用，让自己的AI智能体访问共享给他们的Microsoft 365数据。`,
      "",
      `发布者为${p.publisher}；Microsoft可能会将其显示为未验证。所请求的权限均为委托权限：应用只能看到登录者本人能看到的内容。`,
      "",
      ...(p.teams
        ? [
            "每个级别都包含读取Teams消息的权限（Chat.Read和ChannelMessage.Read.All，均为委托权限）。智能体会读取登录者所参与的聊天和频道中的消息，包括其他人发给登录者的消息。Microsoft将委托权限ChannelMessage.Read.All显示为“Read user channel messages”；“Read all channel messages”是应用程序权限的名称，本应用不会请求该权限。在“完全”级别，智能体还可以用登录者的名义发送Teams消息（ChatMessage.Send和ChannelMessage.Send），每次发送前都会先征得登录者许可。与邮件一样，消息内容会传送给登录者的智能体所使用的语言模型。如果您不希望智能体读取Teams消息，请告知我们，我们会发送不含这些权限的链接。",
            "",
          ]
        : [
            "这些链接不包含Teams消息权限，因此智能体无法访问Teams聊天或频道。",
            "",
          ]),
      "请批准一个或多个级别：",
      ...p.links.map((l) => `${l.level}：${l.url}`),
      "",
      "批准需要Cloud Application Administrator角色。完成后，Microsoft会显示空白页面。您可以在Enterprise applications中限制该应用（Assignment required）或将其移除。",
      "",
      "此致",
      p.publisher,
    ].join("\n"),
  removeTitle: (label) => `移除${label}？`,
  removeBody:
    "该组织的Microsoft连接将在此服务器上停止工作。不会在Microsoft端撤销任何内容。",
  removeOwn: "你自己组织成员的连接也会停止。",
  moreRemove: [
    "成员的连接卡片会说明原因。文件会保留在他们的主目录中。重新添加该组织后，无需登录即可恢复连接。",
    "只有该组织自己的管理员才能彻底切断访问。",
  ],
  removeConfirm: "移除",
  removed: (label) => `已移除${label}。`,
  waiting: "正在等待服务器…",
  uncertain:
    "服务器没有响应，因此无法确认更改是否已生效。请先重新读取信息，再重试。",
  reread: "重新读取",
});
