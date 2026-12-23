import { locale } from "../../../i18n";
import { pendingConversationText } from "../../pendingConversation";

export default locale("zh-CN", pendingConversationText, {
  loading: "正在加载对话…",
  retry: "重试",
  newConversation: "新建对话",
  newWorktreeAgent: "新建工作树智能体",
  unconfirmed: "无法确认状态",
  notCreated: "未创建",
  creatingWorktree: "正在创建工作树",
  workspace: "工作区",
  stateUnconfirmed: "无法确认对话状态",
  conversationNotCreated: "对话未创建",
  agent: "智能体",
  modelUnknown: "模型未知",
  manyReturned: "这些消息未发送，已放回输入框。",
  oneReturned: "消息未发送，已放回输入框。",
  edit: "编辑",
  notCreatedReason: "对话未创建。",
  creationUnconfirmed: "无法确认对话是否已创建。",
  worktreeLead: (workspace) => <>在工作区{workspace}中新建工作树智能体</>,
  worktreeFirst: (base) => (
    <>
      第一条消息会{base ? <>从分支{base}</> : "从工作区的当前分支"}
      创建独立的工作树和分支，并在其中启动智能体。标题根据对话生成。
    </>
  ),
  worktreeDirty: (n) => `不包含工作区中${n}项未提交的更改。`,
  worktreeMerge: "如需合并或舍弃这些工作，请告诉智能体；顶栏会显示Git状态。",
});
