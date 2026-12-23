import { locale } from "../../../i18n";
import { workspaceActionsText } from "../../workspaceActions";

export default locale("zh-TW", workspaceActionsText, {
  group: "工作區操作",
  copyPath: "複製路徑",
  pathCopied: "路徑已複製",
  pathNotCopied: "無法複製路徑",
  openGitHub: "在GitHub中開啟",
  openGitHubRepo: (repo) => `在GitHub中開啟 · ${repo}`,
  noOrigin: "此工作區沒有GitHub origin。",
  rename: "變更顯示名稱…",
  restore: "恢復顯示工作區",
  hide: "隱藏工作區",
  restoreHint: "在側邊欄中重新顯示此工作區",
  hideHint: "隱藏：將工作區移到側邊欄的「已隱藏」分組。檔案和對話會保留。",
  delete: "刪除工作區…",
  deleteUnavailable: "暫時無法刪除工作區：目前不允許變更。",
  changesUnavailable: "目前不允許變更。",
  newWorktree: "新增工作樹",
  newWorktreeIn: (name) => `在工作區${name}中新增工作樹代理`,
  newWorktreeHint: "新增工作樹代理：基於目前分支建立獨立的工作樹和分支",
  startConversation: "開始新的代理對話",
  newConversationIn: (name) => `在工作區${name}中新對話`,
  newConversation: "新對話",
  startConversationWith: (model) => `開始新的代理對話：${model}`,
  newConversationWith: (model) => `新對話：${model}`,
});
