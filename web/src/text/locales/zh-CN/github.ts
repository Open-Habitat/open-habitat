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
  samlShort: (owner) => `请重新授权访问组织${owner}的GitHub资源。`,
  samlSteps: (owner) =>
    `请先在GitHub上登录组织${owner}。Habitat无法在浏览器中续期此连接。如果GitHub提示使用的是GitHub CLI，请在终端运行 gh auth refresh --hostname github.com。否则，请在原来连接GitHub的地方续期。`,
  renew: "恢复 GitHub 访问",
  renewIntro: "请先登录组织，然后续期Habitat的GitHub连接。",
  renewFirst: (owner) => `1. 登录${owner}`,
  renewReturn: "GitHub会在新标签页中打开。登录后请返回此处。",
  renewSecond: "2. 继续前往GitHub",
  renewDeviceInstructions:
    "打开 GitHub，用原来的 GitHub 账号输入验证码。如果组织名称旁有 Authorize 按钮，也请点击。",
  renewChecking: "正在检查Habitat能否读取仓库…",
  renewReadable: (repo) => `Habitat现在可以读取${repo}了。`,
  renewUnreadable: (repo) =>
    `Habitat仍无法读取${repo}。请在GitHub中检查访问权限。`,
  renewUnavailable: "无法检查GitHub访问权限，请重试。",
  renewFailure: {
    failed: "未能恢复访问。Habitat 没有替换原来的 GitHub 登录。",
    expired: "验证码已过期。Habitat 没有替换原来的 GitHub 登录。",
    changed: "GitHub 登录在此期间发生了变化。Habitat 没有更改它。",
    wrongAccount:
      "你选择了另一个 GitHub 账号。原有连接已保留。请用之前的账号重试。",
    unknown: "Habitat 无法确认访问是否已恢复。请重新检查仓库。",
  },
});
