import { locale } from "../../../i18n";
import { spinoffsText } from "../../spinoffs";

export default locale("zh-TW", spinoffsText, {
  agent: "代理",
  askLive: "唯讀 · 通過主代理提問",
  askEnded: "已結束 · 主代理可以處理此工作",
  ask: "提問",
  result: "結果",
  landed: (branch) => `已合併到${branch || "源分支"}`,
  recover: "通過主代理恢復：",
  decideQuestion: "工作仍然保留。",
  decide: "請讓代理處理。",
  tell: "告訴代理",
  historyUnread: "無法讀取工作代理的歷史記錄。",
  unsupported: (harness) =>
    `Habitat不會讀取${harness}工作代理的對話，因此其工作以終端機形式顯示。`,
  replaces: "找到工作代理的工作階段後，其回覆和工具會取代此處的終端機。",
  truncated: "顯示的是工作代理歷史記錄中最近的部分。",
  promptTitle: "工作代理停在其終端機的提示處",
  showTerminal: "顯示終端機",
  promptHow: (attach) => (
    <>
      瀏覽器中的終端機為唯讀，因此無法在此處回應提示。請在工作代理的原生終端機（
      {attach}
      ）中回應；主代理也可以取消該工作代理並重新啟動它。
    </>
  ),
  terminalLabel: "工作代理的終端機",
  terminal: "終端機",
  readOnly: "唯讀",
  expand: "在完整檢視中開啟終端機",
  terminalMissing: "找不到工作代理的終端機。",
  closedTitle: "工作代理的終端機已關閉。",
  closed: (unsupportedHarness) =>
    `工作代理已結束${unsupportedHarness ? `，且Habitat不會讀取${unsupportedHarness}工作代理的對話` : "，且無法讀取其對話"}。其報告仍然保留。`,
  arrived: "歷史記錄現已可讀：終端機現在位於對話末尾。",
  worker: "工作代理",
  toParent: (title) => `前往主對話：${title}`,
  mainAgent: "主代理",
  mainConversation: "主對話",
  readOnlyControl: "唯讀",
  header: {
    openDetails: "開啟工作代理的詳細資訊。",
    unknownValue: "?",
    gitReading: "正在讀取工作代理的Git狀態。",
    gitUnknown: "無法讀取工作代理的Git狀態：找不到其工作樹或分支。",
    gitLanded: (branch) =>
      `工作代理的工作已合併到${branch || "其源分支"}，其工作樹已不存在。`,
    gitBranchOnly:
      "工作代理的工作樹已不存在，或Habitat無法識別它，因此無法顯示檔案。數量根據工作代理的分支讀取。",
    gitFetch:
      "開啟此檢視時會讀取工作代理的分支。無法從瀏覽器重新整理工作代理的工作樹。",
    workerBranch: "工作代理的分支",
    contextClaude:
      "上下文的占用情況未知：Habitat目前還不會讀取Claude Code的用量資訊。",
    contextUnread: "上下文的占用情況未知：尚未找到工作代理的工作階段。",
    contextUnsupported:
      "上下文的占用情況未知：Habitat不會讀取此代理的工作階段。",
    contextFirst: "工作代理首次回覆後，才能得知上下文的占用情況。",
    modelUnknown: (reason, profile) =>
      `模型未知：${reason === "unsupported" ? "Habitat不會讀取此代理的工作階段" : reason === "unnamed" ? "工作代理的工作階段未註明模型" : "尚未找到工作代理的工作階段"}。${profile ? `配置檔為${profile}。` : ""}`,
    pr: (n) => `PR #${n}`,
    prState: {
      open: "開放",
      draft: "草稿",
      closed: "已關閉",
      merged: "已合併",
    },
    prChecks: (passed, failed, pending) =>
      `檢查：${passed}項通過，${failed}項失敗，${pending}項待完成。`,
    prOpen: (n) => `在GitHub上開啟PR #${n}。`,
  },
  facts: {
    parent: "主對話",
    agent: "代理",
    profile: (profile) => ` · 配置檔${profile}`,
    history: "歷史記錄",
    readable: "可讀取",
    unsupported: "Habitat不會讀取此代理的歷史記錄",
    notFound: "尚未找到工作階段",
    state: "狀態",
    source: "源分支",
    branch: "保留的分支",
    worktree: "工作樹",
    run: "執行",
    model: "模型",
    context: "上下文",
    pullRequest: " pull request ",
    pullRequestUrl: " pull request 地址",
    unknown: "未知",
  },
  stale: "無法讀取工作代理的狀態。Habitat會重新檢查。",
  lastKnown: "你看到的是最近一次已知的狀態。",
  back: "返回對話",
  conversation: "工作代理的對話",
  empty: "還沒有工作代理的詳細資訊。",
  runContext: "Taskfleet給工作代理的執行指令",
});
