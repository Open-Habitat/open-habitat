import { locale } from "../../../i18n";
import { workspaceActionsText } from "../../workspaceActions";

export default locale("zh-CN", workspaceActionsText, {
  group: "工作区操作",
  copyPath: "复制路径",
  pathCopied: "路径已复制",
  pathNotCopied: "无法复制路径",
  openGitHub: "在GitHub中打开",
  openGitHubRepo: (repo) => `在GitHub中打开 · ${repo}`,
  noOrigin: "此工作区没有GitHub origin。",
  rename: "更改显示名称…",
  restore: "恢复显示工作区",
  hide: "隐藏工作区",
  restoreHint: "在侧栏中重新显示此工作区",
  hideHint: "隐藏：将工作区移到侧栏的“已隐藏”分组。文件和对话会保留。",
  delete: "删除工作区…",
  deleteUnavailable: "暂时无法删除工作区：当前不允许更改。",
  changesUnavailable: "当前不允许更改。",
  newWorktree: "新建工作树",
  newWorktreeIn: (name) => `在工作区${name}中新建工作树智能体`,
  newWorktreeHint: "新建工作树智能体：基于当前分支创建独立的工作树和分支",
  startConversation: "开始新的智能体对话",
  newConversationIn: (name) => `在工作区${name}中新建对话`,
  newConversation: "新建对话",
  startConversationWith: (model) => `开始新的智能体对话：${model}`,
  newConversationWith: (model) => `新建对话：${model}`,
});
