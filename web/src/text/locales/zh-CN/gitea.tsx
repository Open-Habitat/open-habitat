import { locale } from "../../../i18n";
import { giteaText } from "../../gitea";

export default locale("zh-CN", giteaText, {
  api: {
    ok: "令牌可用",
    token_rejected: "Gitea拒绝了此令牌",
    insufficient_scope: "令牌缺少读取权限",
    account_mismatch: "令牌属于另一个账号",
    unreachable: "无法连接到Gitea服务器。",
    tls_untrusted: "无法验证服务器的证书",
    redirect_refused: "服务器重定向到了另一个地址",
    forbidden_destination: "不能连接到此地址",
    not_gitea: "此地址没有Gitea响应",
  },
  readOnly:
    "只读：令牌缺少代码仓库的写入权限（write:repository），因此无法推送。请换用具有此权限的令牌。",
  teaLogin: "tea登录",
  check: "检查",
  replace: "更换令牌…",
  disconnectOpen: "断开连接…",
  ambiguous:
    "tea的设置中有两个此账号的登录项。请用tea删除其中一个，在此之前两个都不会使用。",
  noToken:
    "此tea登录不使用访问令牌，因此Habitat不会使用它。你仍然可以通过tea使用。",
  repos: "Git代码仓库",
  gitPush: "克隆、获取和推送都使用此令牌。你的智能体也可以使用它。",
  gitFetch: "克隆和获取使用此令牌。你的智能体也可以使用它。",
  gitForeign:
    "你的Git设置为此服务器配置了另一个凭据助手，因此Habitat不会在Git中使用此令牌。",
  gitNotYet: "Git尚未使用此令牌。Git设置恢复正常之前无法克隆。",
  repair: "修复Git设置",
  pushUnknown:
    "无法检查推送是否可用：此账号没有可以推送的代码仓库，或者Gitea没有响应。",
  addressHint: "请输入服务器的HTTPS地址，例如https://git.example.org。",
  tokenMissing: "请输入访问令牌。",
  replaced: "已更换令牌",
  connected: "已连接账号",
  replaceTitle: "更换Gitea访问令牌",
  connectTitle: "连接Gitea",
  uncertain:
    "与服务器的连接中断，无法确定更改是否已保存。页面会重新读取当前情况；请先查看，再决定是否重试。",
  close: "关闭",
  readOnlyClone: "使用此令牌也可以克隆和获取。",
  canChoose: "现在可以选择Gitea代码仓库作为新工作区。",
  pushWorks: "在Git中也可以用同一令牌推送。",
  savedNotGit:
    "令牌已保存，但Git尚未使用它，因此Git设置恢复正常之前无法克隆代码仓库。",
  done: "完成",
  replaceFor: (user, server) => (
    <>
      请输入账号{user}在服务器{server}
      上的新令牌。如果Gitea不接受新令牌，旧令牌会继续有效。
    </>
  ),
  address: "Gitea服务器地址",
  token: "个人访问令牌",
  tokenPlaceholder: "粘贴在Gitea中创建的令牌",
  hideToken: "隐藏令牌",
  showToken: "显示令牌",
  hide: "隐藏",
  show: "显示",
  whereToken: (open) => `从哪里获取令牌？${open ? "−" : "+"}`,
  inGitea: "在Gitea中：设置 → 应用",
  scopes: (code) => (
    <>
      创建新的访问令牌，并授予用户数据的读取权限和代码仓库的写入权限（
      {code("read:user")}、{code("write:repository")}
      ）。有了写入权限，你和你的智能体就可以用Git推送；Gitea中的受保护分支和你的账号权限仍会像以前一样加以限制。如果只有读取权限（
      {code("read:repository")}），可以克隆和获取，但不能推送。
    </>
  ),
  copyHere: "将令牌复制到这里。具体的权限选项取决于Gitea的版本。",
  agentNote: "你的智能体也可以使用你连接的Gitea账号。",
  connect: "连接",
  cancel: "取消",
  checking: "正在检查…",
  replaceToken: "更换令牌",
  connectAccount: "连接账号",
  disconnectTitle: "断开Gitea账号",
  disconnectEffect:
    "令牌会从此服务器上你的tea设置中移除。已克隆的工作区会保留，但获取更新时不再使用此令牌。令牌不会在Gitea中撤销：如果不再需要，请在Gitea的设置中删除它。已经取得此令牌的智能体可以继续使用它，直到你在Gitea中将其删除。",
  disconnect: "断开连接",
});
