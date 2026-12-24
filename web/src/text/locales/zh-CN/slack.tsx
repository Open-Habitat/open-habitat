import { locale } from "../../../i18n";
import { slackText } from "../../slack";

export default locale("zh-CN", slackText, {
  title: "Slack",
  setup: (manifest, apps) => (
    <>
      使用{manifest}创建并安装一个内部应用。从{apps}
      页面复制它的User OAuth Token，然后粘贴到这里。
    </>
  ),
  manifest: "应用清单",
  apps: "OAuth & Permissions",
  token: "Slack的User OAuth Token",
  verify: "验证令牌",
  verified: (team, user) => `已验证：工作区${team}，用户${user}。`,
  workspace: (team, user) => `工作区${team} · 用户${user}`,
  save: "连接工作区",
  remove: "断开连接",
  retryRemove: "再次尝试断开连接",
  pending: "尚未确认是否已断开连接。",
  saved: "工作区已连接，可供读取。请在新对话中使用Slack工具。",
  removed: "已在Habitat中断开连接。",
  revoke: (apps) => <>要在Slack中撤销令牌，请打开该应用的{apps}页面。</>,
  loading: "正在读取Slack连接…",
  unavailable: "Slack目前不可用。",
  denied: "Slack不接受此令牌。请检查你复制的是否为User OAuth Token。",
  excess:
    "令牌的权限超出了允许的读取范围。请在Slack中移除多余的权限，然后重新安装应用。",
  excessNames: (scopes) => `多余的权限包括：${scopes}。`,
  missing: "令牌没有Slack读取权限。请检查应用的权限范围。",
  changed: "工作区或用户发生了变化。请重新验证令牌。",
  different: "此工作区已用另一个Slack用户连接。请先断开原有连接，再切换用户。",
  limit: "请先断开一个Slack工作区，再连接其他工作区。",
  saveUncertain: "Habitat无法确认是否已连接。请检查状态，必要时重新连接。",
});
