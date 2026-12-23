import { locale } from "../../../i18n";
import { codeHostsText } from "../../codeHosts";

export default locale("zh-CN", codeHostsText, {
  connected: "可用",
  connectedDesc: "Git和gh可在工作区中正常使用。",
  disconnected: "未连接",
  disconnectedDesc: "智能体无法推送到GitHub，gh也无法使用。",
  expired: "GitHub不再接受你的授权",
  expiredDesc: "请重新连接，以便在工作区中使用GitHub。",
  pending: "正在连接",
  pendingDesc: "正在准备GitHub连接。请等待完成后再使用Git操作。",
  partial: "部分连接",
  partialDesc: "GitHub连接尚未完全就绪，Git操作可能会失败。",
  unknown: "状态未知",
  unknownDesc: "目前无法确认GitHub连接的状态。",
  checking: "正在检查",
  checkingDesc: "服务器正在向GitHub查询连接状态。这里的状态会自动更新。",
  timedOut: "GitHub连接检查未能及时完成",
  timeoutDesc: "Habitat会再次检查连接。",
  githubErrorDesc: "GitHub返回了错误。Habitat会再次检查连接。",
  unrecognizedDesc:
    "服务器上的gh返回了服务器无法识别的结果，因此无法确认连接状态。可在终端中运行gh auth status了解详情。",
  unreachable: "GitHub没有响应",
  unreachableDesc: "你的授权仍已保存。Habitat会再次检查连接。",
  verifying: "GitHub拒绝了一次你的授权",
  verifyingDesc: "Habitat会再次检查你的授权。",
  pushBroken: "修复GitHub连接之前无法推送。本地工作可以继续。",
  pushPartial: "GitHub连接就绪之前，推送可能会失败。本地工作可以继续。",
  pushWaits: "目前无法推送。你可以继续在本地工作。",
  giteaTrouble: (host) =>
    `与${host}的连接恢复正常之前，无法拉取和推送。本地工作可以继续。`,
  gitlabTrouble: (host) =>
    `与GitLab服务器${host}的连接恢复正常之前，无法拉取和推送。本地工作可以继续。`,
  intro: "工作区从这些服务克隆，智能体也向这些服务推送。",
  signedInAs: (login) => `账号${login}`,
  logoutKeeps: "在浏览器中退出登录不会移除服务器上的授权。",
  connect: "连接GitHub",
  reconnect: "重新用GitHub登录",
  disconnectedNotice: "已从此服务器断开连接。授权仍保留在你的GitHub账号中。",
  imported: "已导入的工作区",
  importedNote:
    "请在侧栏中打开和移除工作区。这里显示每个工作区使用哪个服务的凭据进行同步。",
  noneImported:
    "还没有从这些服务导入工作区。“新建工作区”会列出上述服务中的代码仓库。",
  newWorkspace: "新建工作区…",
  wfTitle: "GitHub Actions工作流",
  wfExplain:
    "智能体无法更改工作流。请仅在需要处理CI时允许：工作流可以读取代码仓库的机密信息。",
  wfShort:
    "智能体可以更改GitHub Actions工作流，而工作流可以读取代码仓库的机密信息。",
  wfOff: "未允许",
  wfOn: "已允许",
  wfMissing: "缺少权限",
  wfUnknown: "未知",
  wfPending: "未完成",
  wfOnDesc: "智能体可以更改工作流，而工作流可以读取代码仓库的机密信息。",
  wfPendingDesc: "GitHub登录未完成。权限没有变化。",
  wfMissingDesc:
    "你已允许更改工作流，但当前授权缺少此权限。包含工作流更改的推送会失败。",
  wfUnknownDesc:
    "无法读取授权所含的权限，因此不清楚此权限是否有效。可在终端中运行gh auth status查看。",
  allow: "在GitHub上允许",
  allowAgain: "重新允许",
  keepOff: "不允许",
  removePerm: "移除权限",
  cancelSignIn: "取消",
  retry: "重试",
  scopeNames: {
    repo: "代码仓库",
    "read:org": "组织（读取）",
    gist: "Gist代码片段",
    workflow: "更改工作流",
  },
  scopesLabel: "权限：",
  scopesUnknown: "无法读取权限。",
  saidKeptOff: "好的。不允许更改工作流，也不会再提示缺少此权限。",
  wfSaveFailed: "未能保存选择。请重试。",
});
