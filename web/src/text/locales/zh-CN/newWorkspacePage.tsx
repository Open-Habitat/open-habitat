import { locale } from "../../../i18n";
import { newWorkspacePageText } from "../../newWorkspacePage";

const failures = {
  start: "未能开始克隆",
  retry: "重新尝试失败",
  cancel: "未能取消",
  dismiss: "未能关闭通知",
  remove: "未能移除",
};

export default locale("zh-CN", newWorkspacePageText, {
  partial: "未完成的目录有一部分未能移除。请重试。",
  refusals: {
    busy: "另一个克隆正在进行。请等待它完成。",
    conflict: "目标目录已存在。请查看工作区列表。",
    empty: "代码仓库是空的，因此还不能克隆为工作区。",
    gitea: "Gitea连接目前不可用。请在“设置 › 代码托管服务”中检查。",
    gitlab:
      "GitLab连接目前不可用：令牌可能已过期，或Git设置尚未完成。请在“设置 › 代码托管服务”中检查。",
    rewritten:
      "你的Git设置（url.insteadOf）将此代码仓库的地址重定向到了别处，因此未开始克隆。请移除针对该服务器地址的重定向，然后重试。",
    auth: "GitHub凭据不可用。请在“设置 › 代码托管服务”中连接GitHub。",
    login: "请重新登录，然后重试。",
  },
  failed: (action) => `${failures[action]}。请先查看上方的情况，再重试。`,
  giteaFailure: {
    token_rejected: "Gitea拒绝了令牌",
    insufficient_scope: "令牌缺少代码仓库的读取权限",
    unreachable: "服务器没有响应",
    tls_untrusted: "无法验证服务器的证书",
    redirect_refused: "服务器重定向到了另一个地址",
    forbidden_destination: "不能连接到此地址",
    not_gitea: "服务器的响应不符合预期",
    native_unavailable: "无法读取tea的设置",
    account_mismatch: "令牌现在属于另一个Gitea账号",
  },
  gitlabFailure: {
    token_rejected: "GitLab拒绝了令牌",
    token_expired: "令牌已过期，因此不显示项目",
    insufficient_scope: "令牌缺少read_api权限",
    unreachable: "服务器没有响应",
    tls_untrusted: "无法验证服务器的证书",
    redirect_refused: "服务器重定向到了另一个地址",
    forbidden_destination: "不能连接到此地址",
    not_gitlab: "服务器的响应不符合预期",
    native_unavailable: "无法读取glab的设置",
    account_mismatch: "令牌现在属于另一个GitLab账号",
  },
  incomplete: {
    limit: "代码仓库的数量超过了一次读取的上限",
    interrupted: "读取中断",
    inconsistent: "列表在读取过程中发生了变化",
  },
  lookupAuth: "GitHub连接恢复正常之前，无法查找或克隆代码仓库。",
  asWorkspace: "工作区",
  cannotStart: "目前无法开始克隆。",
  localGitHubFailure: "GitHub操作未完成。",
  oneAtATime: (name) => `正在克隆${name}。一次只能进行一个克隆。`,
  gitlabExpired: "GitLab令牌已过期。请先在“代码托管服务”中更换，再进行克隆。",
  checkConnection: "检查连接",
  codeHosts: "代码托管服务",
  giteaFailed: "目前无法获取Gitea代码仓库。其他代码仓库仍会显示。",
  giteaSourceFailed: (host, user, why) =>
    `未能获取Gitea ${host}（${user}）的代码仓库：${why ?? "原因未知"}。`,
  giteaIncomplete: (host, user, why) =>
    `Gitea ${host}（${user}）的列表不完整：${why ?? "未能读取全部代码仓库"}。`,
  gitlabFailed: "目前无法获取GitLab项目。其他代码仓库仍会显示。",
  gitlabSourceFailed: (host, why) =>
    `GitLab ${host}：${why ?? "未能获取项目"}。请检查连接：`,
  gitlabElsewhere: (host, count, origin) =>
    `GitLab ${host}：有${count}个项目未列出，因为服务器给出的项目地址是${origin ?? "另一个地址"}，而Habitat不会向那里发送令牌。需要由GitLab管理员修正external_url。`,
  gitlabIncomplete: (host, why) =>
    `GitLab ${host}的列表不完整：${why ?? "未能读取全部项目"}。`,
  title: "新建工作区",
  intro: (sources, src) => (
    <>
      {sources === "all"
        ? "从GitHub、Gitea或GitLab克隆代码仓库"
        : sources === "gitlab"
          ? "从GitHub或GitLab克隆代码仓库"
          : sources === "gitea"
            ? "从GitHub或Gitea克隆代码仓库"
            : "克隆GitHub代码仓库"}
      ，或在你主目录的{src}文件夹中创建空目录。
    </>
  ),
  clones: "克隆",
  clonesFailed: "目前无法获取克隆状态。显示的内容可能已过时。",
  source: "工作区来源",
  cloneRepo: "克隆代码仓库",
  cloneGitHub: "从GitHub克隆",
  newDirectory: "新建目录",
  details: "代码仓库详情",
  gitlabLoading: "正在从GitLab获取项目…",
  gitlabMissing: "在此GitLab连接的项目中找不到该项目。",
  giteaLoading: "正在从Gitea获取代码仓库…",
  giteaMissing: "在此Gitea连接的代码仓库中找不到该代码仓库。",
  searching: (name) => `正在查找${name}…`,
  notFound: (name) => `代码仓库${name}不存在，或你无权访问。`,
  needsGitHub: (fix) => `克隆需要GitHub连接。请使用通知中的“${fix}”。`,
  unreachable: "无法连接到GitHub。请稍后重试。",
  invalidName: "请检查名称：只能使用小写字母、数字和. _ -",
  workspacesUnknown: "无法检查工作区。请刷新视图。",
  createUncertain: "无法确认是否已创建。请先查看工作区列表，再重试。",
  name: "名称",
  namePlaceholder: "my-project",
  nameSlot: "名称",
  createHint: (path) => <>将创建{path}并初始化为Git代码仓库。</>,
  creating: "正在创建…",
  create: "创建工作区",
});
