import { locale } from "../../../i18n";
import { githubText } from "../../github";

export default locale("zh-CN", githubText, {
  expired: {
    title: "GitHub连接已过期或被撤销",
    text: "GitHub不再接受服务器的授权，服务器也无法自行续期。请重新连接：GitHub会让你返回此处，通常不会询问任何内容。",
    short: "推送和gh无法使用。服务器无法自行续期授权。",
    place:
      "GitHub不再接受服务器上保存的授权：它已过期或被撤销。无法获取代码仓库列表，也无法克隆代码仓库。",
    fix: "重新连接",
  },
  disconnected: {
    title: "未连接GitHub",
    text: "服务器上没有你的GitHub登录信息，因此推送、克隆和gh无法使用。本地工作和对话可以正常进行。",
    short: "连接之前，推送和gh无法使用。",
    place: "服务器上没有你的GitHub登录信息，因此无法获取代码仓库列表。",
    fix: "连接GitHub",
  },
  unreachable: {
    title: "GitHub没有响应",
    text: "你的授权仍已保存。Habitat会再次检查连接。你可以继续在本地工作。",
    short: "Habitat会再次检查连接。",
    place: "Habitat会再次检查连接。未能加载代码仓库列表。",
  },
  oauthTitle: (owner) => `组织${owner}尚未批准服务器的GitHub应用`,
  oauthText: (owner) =>
    `组织${owner}限制第三方应用的访问，因此推送、克隆和gh无法用于该组织的代码仓库。请在GitHub设置（Authorized OAuth Apps）中申请批准：所有者会收到申请通知，获批后此警告会自动消失。`,
  oauthShort: (owner) => `需要组织${owner}的所有者批准该应用。`,
  oauthPlace: (owner) =>
    `组织${owner}限制第三方应用的访问，因此服务器看不到该组织的代码仓库。请在GitHub设置中申请批准；组织的所有者会收到申请通知。`,
  oauthFix: "在GitHub上申请批准",
  samlTitle: (owner) => `组织${owner}要求单点登录`,
  samlText: (owner) =>
    `组织${owner}使用SAML单点登录，而服务器的GitHub授权尚未获准用于该组织，因此推送、克隆和gh无法用于该组织的代码仓库。请在GitHub上完成该组织的单点登录，然后重新连接。`,
  samlShort: (owner) => `请完成组织${owner}的单点登录，然后重新连接。`,
  samlPlace: (owner) =>
    `组织${owner}要求SAML单点登录，但服务器的GitHub授权尚未完成此步骤。请在GitHub上完成该组织的单点登录，然后重新连接。`,
  reconnect: "重新连接",
});
