import { locale } from "../../../i18n";
import { pendingConversationText } from "../../pendingConversation";

export default locale("zh-TW", pendingConversationText, {
  loading: "正在載入對話…",
  retry: "重試",
  newConversation: "新對話",
  newWorktreeAgent: "新的工作樹代理",
  unconfirmed: "無法確認狀態",
  notCreated: "未建立",
  creatingWorktree: "正在建立工作樹",
  workspace: "工作區",
  stateUnconfirmed: "無法確認對話的狀態",
  conversationNotCreated: "對話未建立",
  agent: "代理",
  modelUnknown: "模型不明",
  manyReturned: "這些訊息沒有送出，已放回輸入框。",
  oneReturned: "訊息沒有送出，已放回輸入框。",
  edit: "編輯",
  notCreatedReason: "對話未建立。",
  creationUnconfirmed: "無法確認對話是否已建立。",
  worktreeLead: (workspace) => <>工作區{workspace}中的新工作樹代理</>,
  worktreeFirst: (base) => (
    <>
      傳送第一則訊息時，會{base ? <>從分支{base}</> : "從工作區目前的分支"}
      建立專屬的工作樹和分支，並在其中啟動代理。標題會依對話內容產生。
    </>
  ),
  worktreeDirty: (n) => `不包含工作區中${n}項未提交的變更。`,
  worktreeMerge: "要合併或捨棄這些工作，請告訴代理；頂端列會顯示Git狀態。",
});
