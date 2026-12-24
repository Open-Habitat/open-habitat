import { locale } from "../../../i18n";
import { workspaceActionsText } from "../../workspaceActions";

export default locale("ja", workspaceActionsText, {
  group: "ワークスペースの操作",
  copyPath: "パスをコピー",
  pathCopied: "パスをコピーしました",
  pathNotCopied: "パスをコピーできませんでした",
  openGitHub: "GitHubで開く",
  openGitHubRepo: (repo) => `GitHubで開く · ${repo}`,
  noOrigin: "このワークスペースにはGitHubのoriginがありません。",
  rename: "表示名を変更…",
  restore: "ワークスペースを再表示",
  hide: "ワークスペースを非表示",
  restoreHint: "ワークスペースをサイドバーに再表示します",
  hideHint:
    "非表示：ワークスペースをサイドバーの「非表示」グループに移します。ファイルと会話は残ります。",
  delete: "ワークスペースを削除…",
  deleteUnavailable: "現在は変更できないため、ワークスペースを削除できません。",
  changesUnavailable: "現在は変更できません。",
  newWorktree: "新しいワークツリー",
  newWorktreeIn: (name) =>
    `ワークスペース「${name}」に新しいワークツリーのエージェントを作成`,
  newWorktreeHint:
    "新しいワークツリーのエージェント：現在のブランチから、専用のワークツリーとブランチを作ります",
  startConversation: "エージェントとの新しい会話を始める",
  newConversationIn: (name) => `ワークスペース「${name}」で新しい会話`,
  newConversation: "新しい会話",
  startConversationWith: (model) =>
    `エージェントとの新しい会話を始める：${model}`,
  newConversationWith: (model) => `新しい会話：${model}`,
});
