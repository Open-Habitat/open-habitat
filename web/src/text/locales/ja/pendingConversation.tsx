import { locale } from "../../../i18n";
import { pendingConversationText } from "../../pendingConversation";

export default locale("ja", pendingConversationText, {
  loading: "会話を読み込んでいます…",
  retry: "再試行",
  newConversation: "新しい会話",
  newWorktreeAgent: "新しいワークツリーのエージェント",
  unconfirmed: "状態を確認できませんでした",
  notCreated: "未作成",
  creatingWorktree: "ワークツリーを作成しています",
  workspace: "ワークスペース",
  stateUnconfirmed: "会話の状態を確認できませんでした",
  conversationNotCreated: "会話は作成されませんでした",
  agent: "エージェント",
  modelUnknown: "モデル不明",
  manyReturned:
    "メッセージは送信されませんでした。すべてメッセージ欄に戻しました。",
  oneReturned: "メッセージは送信されませんでした。メッセージ欄に戻しました。",
  edit: "編集",
  notCreatedReason: "会話は作成されませんでした。",
  creationUnconfirmed: "会話を作成できたか確認できませんでした。",
  worktreeLead: (workspace) => (
    <>ワークスペース「{workspace}」の新しいワークツリーのエージェント</>
  ),
  worktreeFirst: (base) => (
    <>
      最初のメッセージを送ると、
      {base ? <>ブランチ「{base}」</> : "ワークスペースの現在のブランチ"}
      から専用のワークツリーとブランチが作られ、そこでエージェントが起動します。タイトルは会話の内容から付きます。
    </>
  ),
  worktreeDirty: (n) => `ワークスペースの未保存の変更${n}件は含まれません。`,
  worktreeMerge:
    "作業をマージするか破棄するときは、エージェントに頼んでください。Gitの状態は上部のバーに表示されます。",
});
