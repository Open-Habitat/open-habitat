import { locale } from "../../../i18n";
import { workspaceGitHubText } from "../../workspaceGitHub";

export default locale("zh-CN", workspaceGitHubText, {
  reasons: {
    origin_conflict: "origin指向另一个代码仓库。请先检查本地Git，再发布。",
    remote_conflict:
      "GitHub代码仓库已被使用、可见性不正确，或无法确认是否为空。",
    github_auth_unavailable: "本地GitHub授权与此用户不匹配。",
    workspace_changed: "工作区在检查后发生了变化。请刷新工作区。",
  },
  unconfirmed: "无法确认GitHub或Git的状态。",
  invalidObservation: "检查结果无效。",
  catalogFailed: "无法读取GitHub代码仓库。",
  importing: "正在导入…",
  notFree: "无法确认目标位置未被占用。请检查工作区。",
  progress: (stage, percent, bytes) =>
    `导入：${stage}${percent === undefined ? "" : ` ${percent}%`}${bytes === undefined ? "" : ` · ${bytes}字节`}`,
  importUncertain: "无法确定导入结果。请先检查本地Git，再重试。",
  imported: "代码仓库已导入为工作区。",
  observationFailed: "检查失败。没有更改任何内容。",
  stageRunning: "正在执行步骤…",
  stageUncertain: "无法确认发布步骤是否完成。请先检查GitHub和本地Git，再继续。",
  stageDone: {
    create: "已创建GitHub代码仓库。请重新检查以确认下一步。",
    origin: "已设置origin。请重新检查以确认下一步。",
    push: "已确认推送。请重新检查以确认下一步。",
  },
  label: "GitHub工作区",
  importTitle: "导入GitHub代码仓库",
  showRepos: "显示代码仓库",
  searchRepos: "搜索代码仓库",
  repo: "代码仓库",
  chooseRepo: "选择代码仓库",
  import: "导入为工作区",
  continueTitle: "继续发布到GitHub",
  publishTitle: "发布到GitHub",
  continueText:
    "GitHub origin没有显示已获取的分支。在执行任何推送步骤之前，请检查所有者、代码仓库和可见性。",
  publishText:
    "每个步骤（创建、设置origin、推送）都需要重新检查。结果不确定的步骤不会自动重复执行。",
  owner: "所有者",
  visibility: "可见性",
  private: "私有",
  public: "公开",
  inspect: "检查GitHub和Git",
  next: (stage, name, visibility) =>
    `下一步：${stage}。目标：${name}（${visibility}）。请输入完全一致的名称以确认。`,
  localGit: "本地Git：",
  clean: "没有更改",
  changes: "有更改",
  stateUnknown: "状态未知",
  head: (head) => `；HEAD ${head ?? "未知"}。`,
  confirm: "确认owner/repository",
  run: (stage) => `执行${stage}`,
  otherRemote: "此工作区有其他远程仓库。只有没有远程仓库的工作区才能发布。",
  remoteUnknown: "无法检查Git的远程仓库。请先刷新信息，再发布。",
});
