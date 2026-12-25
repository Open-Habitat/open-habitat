import { locale } from "../../../i18n";
import { spinoffsText } from "../../spinoffs";

export default locale("zh-CN", spinoffsText, {
  agent: "智能体",
  askLive: "只读 · 通过主智能体提问",
  askEnded: "已结束 · 主智能体可以处理此工作",
  ask: "提问",
  result: "结果",
  landed: (branch) => `已合并到${branch || "源分支"}`,
  recover: "通过主智能体恢复：",
  decideQuestion: "工作仍然保留。",
  decide: "请让智能体处理。",
  tell: "告诉智能体",
  historyUnread: "无法读取工作智能体的历史记录。",
  unsupported: (harness) =>
    `Habitat不会读取${harness}工作智能体的对话，因此其工作以终端形式显示。`,
  replaces: "找到工作智能体的会话后，其回复和工具会取代此处的终端。",
  truncated: "显示的是工作智能体历史记录中最近的部分。",
  promptTitle: "工作智能体停在其终端的提示处",
  showTerminal: "显示终端",
  promptHow: (attach) => (
    <>
      浏览器中的终端为只读，因此无法在此处回应提示。请在工作智能体的原生终端（
      {attach}
      ）中回应；主智能体也可以取消该工作智能体并重新启动它。
    </>
  ),
  terminalLabel: "工作智能体的终端",
  terminal: "终端",
  readOnly: "只读",
  expand: "在完整视图中打开终端",
  terminalMissing: "找不到工作智能体的终端。",
  closedTitle: "工作智能体的终端已关闭。",
  closed: (unsupportedHarness) =>
    `工作智能体已结束${unsupportedHarness ? `，且Habitat不会读取${unsupportedHarness}工作智能体的对话` : "，且无法读取其对话"}。其报告仍然保留。`,
  arrived: "历史记录现已可读：终端现在位于对话末尾。",
  worker: "工作智能体",
  toParent: (title) => `前往主对话：${title}`,
  mainAgent: "主智能体",
  mainConversation: "主对话",
  readOnlyControl: "只读",
  header: {
    openDetails: "打开工作智能体的详细信息。",
    unknownValue: "?",
    gitReading: "正在读取工作智能体的Git状态。",
    gitUnknown: "无法读取工作智能体的Git状态：找不到其工作树或分支。",
    gitLanded: (branch) =>
      `工作智能体的工作已合并到${branch || "其源分支"}，其工作树已不存在。`,
    gitBranchOnly:
      "工作智能体的工作树已不存在，或Habitat无法识别它，因此无法显示文件。数量根据工作智能体的分支读取。",
    gitFetch:
      "打开此视图时会读取工作智能体的分支。无法从浏览器刷新工作智能体的工作树。",
    workerBranch: "工作智能体的分支",
    contextClaude:
      "上下文的占用情况未知：Habitat目前还不会读取Claude Code的用量信息。",
    contextUnread: "上下文的占用情况未知：尚未找到工作智能体的会话。",
    contextUnsupported: "上下文的占用情况未知：Habitat不会读取此智能体的会话。",
    contextFirst: "工作智能体首次回复后，才能得知上下文的占用情况。",
    modelUnknown: (reason, profile) =>
      `模型未知：${reason === "unsupported" ? "Habitat不会读取此智能体的会话" : reason === "unnamed" ? "工作智能体的会话未注明模型" : "尚未找到工作智能体的会话"}。${profile ? `配置档为${profile}。` : ""}`,
    pr: (n) => `PR #${n}`,
    prState: {
      open: "开放",
      draft: "草稿",
      closed: "已关闭",
      merged: "已合并",
    },
    prChecks: (passed, failed, pending) =>
      `检查：${passed}项通过，${failed}项失败，${pending}项待完成。`,
    prOpen: (n) => `在GitHub上打开PR #${n}。`,
  },
  facts: {
    parent: "主对话",
    agent: "智能体",
    profile: (profile) => ` · 配置档${profile}`,
    history: "历史记录",
    readable: "可读取",
    unsupported: "Habitat不会读取此智能体的历史记录",
    notFound: "尚未找到会话",
    state: "状态",
    source: "源分支",
    branch: "保留的分支",
    worktree: "工作树",
    run: "运行",
    model: "模型",
    context: "上下文",
    pullRequest: "拉取请求",
    pullRequestUrl: "拉取请求地址",
    unknown: "未知",
  },
  stale: "无法读取工作智能体的状态。Habitat会重新检查。",
  lastKnown: "你看到的是最近一次已知的状态。",
  back: "返回对话",
  conversation: "工作智能体的对话",
  empty: "还没有工作智能体的详细信息。",
  runContext: "Taskfleet给工作智能体的运行指令",
  chain: "工作智能体",
});
