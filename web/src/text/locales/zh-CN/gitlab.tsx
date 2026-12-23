import { locale } from "../../../i18n";
import { gitlabText } from "../../gitlab";

export default locale("zh-CN", gitlabText, {
  api: {
    ok: "令牌可用",
    token_rejected: "GitLab拒绝了此令牌",
    token_expired: "令牌已过期",
    insufficient_scope: "令牌缺少read_api",
    account_mismatch: "令牌属于另一个账号",
    unreachable: "无法连接到GitLab服务器。",
    tls_untrusted: "无法验证服务器的证书",
    redirect_refused: "服务器重定向到了另一个地址",
    forbidden_destination: "不能连接到此地址",
    not_gitlab: "此地址没有GitLab响应",
  },
  push: {
    yes: "克隆、拉取和推送都使用此令牌。你的智能体也可以使用它。",
    no: "克隆和拉取使用此令牌。无法推送：令牌缺少write_repository。",
    unknown:
      "克隆和拉取使用此令牌。GitLab未说明此令牌是否可以推送；首次推送时才能确定。",
  },
  pushDone: {
    yes: "可用",
    no: "不可用：令牌缺少write_repository",
    unknown: "未知：首次推送时才能确定",
  },
  glabLogin: "glab登录",
  check: "检查",
  replace: "更换令牌…",
  disconnectOpen: "断开连接…",
  ambiguous:
    "glab的设置中有两个此服务器的条目。在你移除其中一个之前，两个都不会使用。",
  keyring:
    "glab将此服务器的令牌保存在操作系统的密钥环中，而Habitat不会读取密钥环。你仍然可以通过glab使用它。",
  oauth:
    "此glab登录是通过浏览器（OAuth）完成的，因此Habitat不会使用它。你仍然可以通过glab使用它。",
  insecure:
    "glab被设置为跳过此服务器的证书检查或使用代理，因此Habitat不会使用此登录。",
  unsupported: "Habitat无法使用此glab登录。你仍然可以通过glab使用它。",
  repos: "Git代码仓库",
  lapsed:
    "GitLab不再接受此令牌，因此在你更换令牌之前无法拉取和推送。本地工作可以继续。",
  gitForeign:
    "你的Git设置为此服务器配置了另一个凭据助手，因此Habitat不会在Git中使用此令牌。",
  gitNotYet: "Git尚未使用此令牌。Git设置恢复正常之前无法克隆。",
  repair: "修复Git设置",
  broken: "不可用",
  pushWorks: "可以推送",
  readOnly: "只读",
  pushUnknown: "能否推送未知",
  accessToken: "访问令牌",
  reading: "正在从GitLab读取…",
  rejected: "GitLab不再接受此令牌。",
  noDetails: "目前未能获取令牌的详细信息。",
  noScopes: "GitLab未提供此令牌的权限或有效期。",
  fine: "细粒度令牌",
  noRights: "没有权限",
  expiredOn: (date) => `已于${date}过期`,
  validUntil: (date) => `有效期至${date}`,
  noExpiry: "没有到期日期",
  renewBefore: (date) =>
    `请在${date}之前在GitLab中创建新令牌，并在此处更换，以免克隆的代码仓库无法继续同步。`,
  apiNote:
    "此令牌具有api权限：你的智能体还可以通过glab，以你的名义更改GitLab中的合并请求、议题和设置。",
  expired: "已过期",
  expiresIn: (days) => `${days}天后过期`,
  valid: "有效",
  addressHint:
    "请输入GitLab的HTTPS地址，例如https://gitlab.com或https://gitlab.example.com。",
  taken: (server, user) =>
    `服务器${server}上已连接账号${user}。glab在每个服务器上只保留一个账号：请先更换其令牌或断开连接。`,
  tokenMissing: "请输入访问令牌。",
  replaced: "已更换令牌",
  connected: "已连接账号",
  replaceTitle: "更换GitLab访问令牌",
  connectTitle: "连接GitLab",
  uncertain:
    "与服务器的连接中断，无法确定更改是否已保存。页面会重新读取当前情况；请先查看，再决定是否重试。",
  close: "关闭",
  token: "令牌",
  validUntilCap: (date) => `有效期至${date}`,
  noExpiryCap: "没有到期日期",
  noValidity: "GitLab未提供有效期",
  cannotPush:
    "你可以克隆和获取更改，但智能体无法推送。如果需要推送，请创建具有read_api和write_repository权限的令牌，并更换现有令牌。",
  apiDone:
    "此令牌具有api权限。它可以使用，但会允许你的智能体更改GitLab中你有权更改的一切内容。权限范围更小的令牌已足以进行克隆和推送。",
  projectsListed: "GitLab的项目现在会显示在“新建工作区”页面的列表中。",
  savedNotGit:
    "令牌已保存，但Git尚未使用它，因此Git设置恢复正常之前无法克隆项目。",
  newWorkspace: "新建工作区…",
  done: "完成",
  createToken: "在GitLab中创建令牌",
  addressFirst: "请先输入地址，之后该链接会打开对应GitLab的令牌页面。",
  replaceFor: (user, server) => (
    <>
      请输入账号{user}在服务器{server}
      上的新令牌。如果GitLab不接受新令牌，旧令牌会继续有效。
    </>
  ),
  address: "GitLab服务器地址",
  personalToken: "个人访问令牌",
  hideToken: "隐藏令牌",
  showToken: "显示令牌",
  hide: "隐藏",
  show: "显示",
  whereToken: (open) => `从哪里获取令牌？${open ? "−" : "+"}`,
  inGitLab: "在GitLab中：Edit profile → Access tokens",
  prefilled: (code) => (
    <>
      该链接会打开已预先填写的页面：名称为Open Habitat，权限为
      {code("read_api")}和{code("write_repository")}
      。请选择到期日期（GitLab通常最多允许一年），然后创建令牌。
    </>
  ),
  scopesExplained: (code) => (
    <>
      {code("read_api")}用于显示你的项目，{code("write_repository")}
      允许克隆和推送。{code("api")}
      也可以使用，但智能体会因此能够更改GitLab中你有权更改的一切内容。
    </>
  ),
  groupTokens: "群组令牌、项目令牌和细粒度令牌也填写在同一个输入框中。",
  agentNote: "你的智能体也可以使用你连接的GitLab账号。",
  connect: "连接",
  cancel: "取消",
  checking: "正在检查…",
  replaceToken: "更换令牌",
  connectAccount: "连接账号",
  disconnectTitle: "断开GitLab账号",
  disconnectEffect:
    "令牌会从此服务器上你的glab设置中移除。已克隆的工作区会保留，但拉取和推送时不再使用此令牌。令牌不会在GitLab中撤销：如果不再需要，请在GitLab的Access tokens页面撤销它。已经取得此令牌的智能体可以继续使用它，直到你将其撤销。",
  disconnect: "断开连接",
  e_forbidden: "不能连接到此地址。请输入GitLab服务器自己的地址。",
  e_unreachable:
    "服务器没有响应。请检查地址。如果GitLab位于公司内网，此服务器的管理员需要允许与其连接。",
  e_tls:
    "无法验证服务器的证书，而Habitat不会跳过检查。如果GitLab使用公司自己的证书颁发机构，此服务器的管理员可以将其添加到受信任列表中。",
  e_redirect: "服务器重定向到了另一个地址。请输入GitLab的最终地址。",
  e_notGitlab:
    "此地址没有GitLab响应。请输入你在浏览器中打开GitLab时使用的地址，例如https://gitlab.example.com。",
  e_token: "令牌无效。请原样粘贴在GitLab中创建的令牌。",
  e_rejected: "GitLab拒绝了此令牌。它可能已被撤销，或未完整复制。",
  e_expired: "令牌已过期。请在GitLab中创建新令牌，并粘贴到此处。",
  e_scope:
    "令牌缺少read_api权限，因此Habitat无法查看你的项目。请创建具有read_api和write_repository权限的令牌。",
  e_account: "令牌所属的GitLab账号与此连接的账号不同。",
  e_exists:
    "此服务器上已连接了一个账号，或同一令牌已在使用。glab在每个服务器上只保留一个账号：请先更换其令牌或断开连接。",
  e_insecure:
    "你的glab设置中包含针对此服务器、但Habitat不使用的设置（例如跳过证书检查或使用代理）。请从glab的设置中移除它们，然后重试。",
  e_ambiguous: "glab的设置中有两个此服务器的条目。请移除其中一个，然后重试。",
  e_busyGlab: "glab正在更改其设置。请稍后重试。",
  e_write: "无法保存glab的设置。没有更改任何内容。",
  e_changed: "连接已更改。页面将刷新。",
  e_unavailable: "GitLab在此服务器上不可用。",
  e_refused: "请求未被接受。没有更改任何内容。",
  e_cloning: "正在使用此连接进行克隆。请停止克隆或等待其完成，然后重试。",
  e_foreign: "你的Git设置已为此服务器配置了另一个凭据助手。Habitat不会覆盖它。",
  e_busy: "另一项更改正在进行。请稍后重试。",
  e_glabOnly: "无法从此处更改这个glab登录。",
  e_checkUnread: "未收到GitLab连接检查的结果。",
  e_noReply: "没有收到响应。页面将刷新；请先检查状态，再决定是否重试。",
  e_noDisconnectReply:
    "没有收到断开连接的结果。页面将刷新；请先检查状态，再决定是否重试。",
  disconnected: (host) =>
    `已断开GitLab ${host}的连接。已克隆的工作区会保留；如有需要，请同时在GitLab中撤销令牌。`,
});
