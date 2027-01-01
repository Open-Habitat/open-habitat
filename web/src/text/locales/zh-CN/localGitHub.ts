import { locale } from "../../../i18n";
import { localGitHubText } from "../../localGitHub";

export default locale("zh-CN", localGitHubText, {
  connect: "连接GitHub",
  disconnected: "未连接",
  connected: (login: string) => `已连接为${login}`,
  lead: "服务器上的gh会使用你的账号登录GitHub，并将登录信息保存在你的服务器账号中，而不是保存在Habitat中。",
  risk: "在此账号下运行的智能体可以读取和写入你的GitHub账号有权访问的代码仓库，包括私有代码仓库和组织的代码仓库。",
  scopes:
    "GitHub会请求代码仓库权限、组织信息的只读权限和gist权限。这些权限无法限制为仅适用于一个代码仓库。",
  keeps: "你的Habitat登录不会改变。",
  proceed: "继续",
  cancel: "取消",
  close: "关闭",
  retry: "重试",
  loading: "正在检查GitHub连接…",
  preparing: "正在获取代码…",
  noCode: "未能及时收到代码。请重试或关闭此窗口。",
  waiting: "正在等待你在GitHub上批准…",
  checking: "正在确认是否已连接到GitHub…",
  cancelling: "正在取消连接…",
  instructions:
    "打开GitHub，输入代码，并批准GitHub CLI。如果你的组织使用SSO，还需在该页面上为组织选择Authorize选项。",
  open: "打开github.com/login/device",
  copy: "复制代码",
  copied: "代码已复制。",
  copyError: "无法复制验证码。请选中屏幕上的验证码并手动复制。",
  error: "GitHub操作失败。请重试。",
  disconnect: "断开连接",
  disconnectTitle: "断开GitHub连接？",
  disconnectDetail:
    "这会在此服务器上退出GitHub登录。你在GitHub中的授权和你的Habitat登录都会保留。",
  confirm: "确认并断开连接",
  disconnecting: "请使用通行密钥确认断开连接。",
});
