import { locale } from "../../../i18n";
import { workspaceGitText } from "../../workspaceGit";

export default locale("zh-CN", workspaceGitText, {
  unreadable: "无法读取Git状态。",
  tooLarge: "Git的响应超出读取上限。",
  unconfirmed: "无法确认Git状态。",
  fetch: {
    remote_ssh_unavailable:
      "获取失败：远程仓库使用SSH，而服务器上没有可用于建立连接的SSH代理程序或密钥。请在终端中获取，或将远程仓库改为HTTPS地址。",
    remote_auth_unavailable:
      "获取失败：远程仓库要求登录，但Git在服务器上未找到凭据。",
    remote_unreachable: "获取失败：无法连接远程仓库。",
    remote_rewritten:
      "未执行获取：你的Git设置（url.insteadOf或pushInsteadOf）会将Gitea远程仓库的地址重定向到别处，或者该远程仓库有多个地址。请在终端中检查设置。",
    remote_not_found: "获取失败：未找到远程仓库，或者你没有访问权限。",
    fetch_timeout: "获取用时超过45秒，已被停止。请在终端中获取。",
    no_remote: "该工作区没有可供获取的远程仓库。",
    fetch_in_progress: "获取已在进行中。",
    workspace_changed: "工作区已更改。请重新读取状态。",
    fetch_failed: "获取失败。Git没有给出可以显示的原因。",
  },
  refused: "服务器未接受获取请求。",
  login: "登录会话已结束。请重新登录。",
  uncertain: "无法确认获取结果。请重新读取状态。",
});
