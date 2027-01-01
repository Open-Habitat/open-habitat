import { locale } from "../../../i18n";
import { integrationsSettingsText } from "../../integrationsSettings";

export default locale("zh-CN", integrationsSettingsText, {
  refusals: {
    imap_credentials_rejected:
      "收件服务器（IMAP）未接受用户名或密码。未保存任何更改。",
    imap_server_unreachable:
      "收件服务器（IMAP）无法连接。请检查服务器名称、端口和安全设置。未保存任何更改。",
    smtp_credentials_rejected:
      "发件服务器（SMTP）未接受用户名或密码。未保存任何更改。",
    smtp_server_unreachable:
      "发件服务器（SMTP）无法连接。请检查服务器名称、端口和安全设置。未保存任何更改。",
    credentials_rejected: "服务器不接受此用户名或密码。未保存任何内容。",
    server_unreachable:
      "无法连接到服务器。请检查服务器的名称、端口和安全设置。未保存任何内容。",
    endpoint_rejected:
      "在该DAV地址没有找到日历或联系人，或服务器重定向到了另一个域名。请检查地址。未保存任何内容。",
    account_exists: "此账号已连接。",
    account_missing: "该账号已不存在。页面将刷新。",
    capability_off: "本站规则不允许使用这类账号。未保存任何内容。",
    provider_unavailable: "此集成在此服务器上不可用。",
    level_unavailable:
      "此级别在此服务器上不可用。请选择其他级别，或让管理员启用它。",
    redirect_invalid: "这不是登录结束时的地址。请从地址栏粘贴完整地址。",
    quota_insufficient:
      "你的主目录空间已不足以容纳所选文件夹。请少选一个文件夹。",
    attempt_active: "登录或首次同步正在进行。请等待其结束。",
    attempt_not_found: "此次登录已失效。请重新开始。",
    organisation_unavailable: "此服务器不允许该组织。请联系服务器管理员。",
    organisation_required:
      "此地址已连接到多个组织。请重新加载页面，然后从卡片上重试。",
  },
  orgUnavailable: (label) => `此服务器不允许${label}。请联系服务器管理员。`,
  gitea: {
    invalid_address: "请输入服务器的HTTPS地址，例如https://git.example.org。",
    forbidden_destination: "不能连接到此地址。请输入Gitea服务器自己的地址。",
    unreachable:
      "服务器没有响应。请检查地址，以及Habitat与该服务器的网络连接。",
    tls_untrusted:
      "无法验证服务器的证书。管理员需要将其证书颁发机构添加到受信任列表中。",
    redirect_refused: "服务器重定向到了另一个地址。请输入Gitea的最终地址。",
    not_gitea: "此地址没有Gitea响应。请检查地址及其可能包含的路径。",
    invalid_token: "令牌中包含访问令牌不应有的字符。请重新复制。",
    token_rejected: "令牌被拒绝。请在Gitea中检查令牌及其读取权限。",
    insufficient_scope:
      "令牌缺少用户数据或代码仓库的读取权限。请授予read:user和write:repository。",
    account_mismatch: "令牌所属的Gitea账号与此连接的账号不同。",
    connection_exists: "此Gitea账号或令牌已连接。",
    native_conflict: "tea的设置中已有同名或重复的登录项。请用tea解决此问题。",
    connection_changed: "连接已更改。页面将刷新。",
    native_busy: "另一项更改正在进行。请稍后重试。",
    write_failed: "无法保存设置。没有更改任何内容。",
    provider_unavailable: "Gitea在此服务器上不可用。",
  },
  giteaAction: {
    clone_running: "正在使用此连接进行克隆。请停止克隆或等待其完成，然后重试。",
    helper_conflict:
      "你的Git设置已为此服务器配置了另一个凭据助手。Habitat不会覆盖它。",
    connection_changed: "连接已更改。页面将刷新。",
    native_busy: "另一项更改正在进行。请稍后重试。",
    unsupported_entry: "无法从此处更改这个tea登录。",
  },
  apple: {
    credentials_rejected:
      "Apple不接受此Apple ID和密码。请确认你输入的是App专用密码，而不是Apple账号本身的密码。未保存任何内容。",
    server_unreachable: "无法连接到Apple。请稍后重试。未保存任何内容。",
    endpoint_rejected: "iCloud未提供日历或通讯录的地址。未保存任何内容。",
    account_exists: "所选服务已连接。",
  },
  reuse: {
    credentials_rejected:
      "已保存的App专用密码不再有效。请创建新密码并在此处输入。未保存任何内容。",
    account_missing: "没有找到已保存的App专用密码。请在此处输入。",
  },
  refused: "请求未被接受。没有更改任何内容。",
  appleRemoved: "已移除Apple账号。",
  removeUncertain:
    "没有收到移除操作的结果。页面将刷新；请先检查状态，再决定是否重试。",
  cancelUncertain:
    "无法确认登录是否已取消。登录仍有可能完成；请在此页面查看情况。",
  stopElsewhere:
    "请在启动同步的浏览器会话中停止同步。如果首次同步由服务器自行继续，则只能通过移除账号来停止。",
  stopping: "正在停止同步。已复制的文件和登录信息会保留。",
  stopUncertain: "无法确认是否已停止。请先检查状态，再决定是否重试。",
  removedKept: (dirs) => `已移除。${dirs.join("和")}仍保留在你的主目录中。`,
  removedTrashed: (dirs) => `已移除。${dirs.join("和")}已移入回收站。`,
  removed: "已移除。",
  giteaCheckUnread: "未收到Gitea连接检查的结果。",
  noReply: "没有收到响应。页面将刷新；请先检查状态，再决定是否重试。",
  giteaDisconnected:
    "已断开Gitea账号。已克隆的工作区仍然保留；如有需要，请同时在Gitea中移除令牌。",
  disconnectUncertain:
    "没有收到断开连接的结果。页面将刷新；请先检查状态，再决定是否重试。",
  listFailed: "无法获取集成。请稍后重试。",
  reading: "正在从工具中读取集成…",
  stale: "无法检查状态。当前显示的是之前的信息。",
});
