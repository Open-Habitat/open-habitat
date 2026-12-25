import { locale } from "../../../i18n";
import { spinoffsText } from "../../spinoffs";

export default locale("zh-TW", spinoffsText, {
  agent: "代理",
  askLive: "唯讀 · 請透過主代理詢問",
  askEnded: "已結束 · 主代理可以處理這項工作",
  ask: "詢問",
  result: "結果",
  landed: (branch) => `已併入${branch || "來源分支"}`,
  recover: "透過主代理救回工作：",
  decideQuestion: "工作還在這裡。",
  decide: "請代理處理。",
  tell: "告訴代理",
  historyUnread: "無法讀取工作代理的歷史記錄。",
  unsupported: (harness) =>
    `Habitat不會讀取${harness}工作代理的對話，因此以終端機顯示其工作。`,
  replaces: "找到工作代理的工作階段後，這裡的終端機會換成它的回覆和工具。",
  truncated: "目前顯示工作代理歷史記錄中最近的部分。",
  promptTitle: "工作代理停在終端機的提示",
  showTerminal: "顯示終端機",
  promptHow: (attach) => (
    <>
      瀏覽器中的終端機是唯讀，因此無法在這裡回應提示。請在工作代理的原生終端機（
      {attach}
      ）中回應；主代理也可以取消這個工作代理，再重新啟動。
    </>
  ),
  terminalLabel: "工作代理的終端機",
  terminal: "終端機",
  readOnly: "唯讀",
  expand: "以完整畫面開啟終端機",
  terminalMissing: "找不到工作代理的終端機。",
  closedTitle: "工作代理的終端機已關閉。",
  closed: (unsupportedHarness) =>
    `工作代理已結束，${unsupportedHarness ? `而Habitat不會讀取${unsupportedHarness}工作代理的對話` : "而且無法讀取其對話"}。報告仍然保留。`,
  arrived: "已可讀取歷史記錄：終端機現在位於對話的最後。",
  worker: "工作代理",
  toParent: (title) => `前往主對話：${title}`,
  mainAgent: "主代理",
  mainConversation: "主對話",
  readOnlyControl: "唯讀",
  header: {
    openDetails: "開啟工作代理的詳細資料。",
    unknownValue: "?",
    gitReading: "正在讀取工作代理的Git狀態。",
    gitUnknown: "無法讀取工作代理的Git狀態：找不到它的工作樹或分支。",
    gitLanded: (branch) =>
      `工作代理的工作已合併到${branch || "它的來源分支"}，工作樹已不存在。`,
    gitBranchOnly:
      "工作代理的工作樹已不存在，或Habitat不知道它在哪裡，因此無法顯示檔案。數字是從工作代理的分支讀取的。",
    gitFetch:
      "開啟這個畫面時，會讀取工作代理的分支。無法從瀏覽器重新整理工作代理的工作樹。",
    workerBranch: "工作代理的分支",
    contextClaude:
      "上下文用了多少不明：Habitat目前還不會讀取Claude Code的用量。",
    contextUnread: "上下文用了多少不明：還沒找到工作代理的工作階段。",
    contextUnsupported:
      "上下文用了多少不明：Habitat不會讀取這個代理的工作階段。",
    contextFirst: "工作代理第一次回覆後，才會知道上下文用了多少。",
    modelUnknown: (reason, profile) =>
      `模型不明：${reason === "unsupported" ? "Habitat不會讀取這個代理的工作階段" : reason === "unnamed" ? "工作代理的工作階段沒有註明模型" : "還沒找到工作代理的工作階段"}。${profile ? `設定檔是${profile}。` : ""}`,
    pr: (n) => `PR #${n}`,
    prState: {
      open: "開啟",
      draft: "草稿",
      closed: "已關閉",
      merged: "已合併",
    },
    prChecks: (passed, failed, pending) =>
      `檢查：${passed}項通過，${failed}項失敗，${pending}項未完成。`,
    prOpen: (n) => `在GitHub上開啟PR #${n}。`,
  },
  facts: {
    parent: "主對話",
    agent: "代理",
    profile: (profile) => ` · 設定檔${profile}`,
    history: "歷史記錄",
    readable: "可以讀取",
    unsupported: "Habitat不會讀取這個代理的歷史記錄",
    notFound: "還沒找到工作階段",
    state: "狀態",
    source: "來源分支",
    branch: "保留的分支",
    worktree: "工作樹",
    run: "執行記錄",
    model: "模型",
    context: "上下文",
    pullRequest: "對應的pull request",
    pullRequestUrl: "pull request網址",
    unknown: "不明",
  },
  stale: "無法讀取工作代理的狀態。Habitat會再次檢查。",
  lastKnown: "你看到的是最後一次已知的狀態。",
  back: "返回對話",
  conversation: "工作代理的對話",
  empty: "還沒有工作代理的詳細資料。",
  runContext: "Taskfleet給工作代理的執行指示",
  chain: "工作代理",
});
