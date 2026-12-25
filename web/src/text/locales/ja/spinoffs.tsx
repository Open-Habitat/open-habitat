import { locale } from "../../../i18n";
import { spinoffsText } from "../../spinoffs";

export default locale("ja", spinoffsText, {
  agent: "エージェント",
  askLive: "読み取り専用 · 質問は親エージェントへ",
  askEnded: "終了 · 作業の処理は親エージェントへ",
  ask: "質問",
  result: "結果",
  landed: (branch) => `${branch || "元のブランチ"}にマージ済み`,
  recover: "親エージェントを通じた復旧：",
  decideQuestion: "作業はまだ残っています。",
  decide: "エージェントに処理を頼んでください。",
  tell: "エージェントに伝える",
  historyUnread: "ワーカーの履歴を読み取れませんでした。",
  unsupported: (harness) =>
    `Habitatは${harness}のワーカーの会話を読み取れないため、作業はターミナルとして表示します。`,
  replaces:
    "ワーカーのセッションが見つかると、ここにはターミナルの代わりにワーカーの返信とツールが表示されます。",
  truncated: "ワーカーの履歴の最新部分を表示しています。",
  promptTitle: "ワーカーがターミナルで入力を待って止まっています",
  showTerminal: "ターミナルを表示",
  promptHow: (attach) => (
    <>
      ブラウザのターミナルは読み取り専用のため、ここからは回答できません。回答するには、ワーカーのネイティブのターミナル（
      {attach}
      ）を使ってください。親エージェントがワーカーをキャンセルして、もう一度起動することもできます。
    </>
  ),
  terminalLabel: "ワーカーのターミナル",
  terminal: "ターミナル",
  readOnly: "読み取り専用",
  expand: "ターミナルを全体表示で開く",
  terminalMissing: "ワーカーのターミナルが見つかりませんでした。",
  closedTitle: "ワーカーのターミナルは閉じています。",
  closed: (unsupportedHarness) =>
    `ワーカーは終了しました。${unsupportedHarness ? `Habitatは${unsupportedHarness}のワーカーの会話を読み取れません。` : "会話は読み取れませんでした。"}報告は残っています。`,
  arrived:
    "履歴を読み取れるようになりました。ターミナルは会話の末尾に移りました。",
  worker: "ワーカー",
  toParent: (title) => `親の会話へ：${title}`,
  mainAgent: "親エージェント",
  mainConversation: "親の会話",
  readOnlyControl: "読み取り専用",
  header: {
    openDetails: "ワーカーの詳細を開く。",
    unknownValue: "?",
    gitReading: "ワーカーのGitの状態を読み取っています。",
    gitUnknown:
      "ワーカーのGitの状態を読み取れませんでした。ワークツリーまたはブランチが見つかりません。",
    gitLanded: (branch) =>
      `ワーカーの作業は${branch || "元のブランチ"}にマージ済みで、ワークツリーはもうありません。`,
    gitBranchOnly:
      "ワーカーのワークツリーがなくなったか、Habitatが把握していないため、ファイルを表示できません。数値はワーカーのブランチから読み取ったものです。",
    gitFetch:
      "ワーカーのブランチは、この画面を開いたときに読み取ります。ワーカーのワークツリーはブラウザからは更新されません。",
    workerBranch: "ワーカーのブランチ",
    contextClaude:
      "コンテキストの使用量は不明です。HabitatはまだClaude Codeの使用状況を読み取れません。",
    contextUnread:
      "コンテキストの使用量は不明です。ワーカーのセッションがまだ見つかっていません。",
    contextUnsupported:
      "コンテキストの使用量は不明です。Habitatはこのエージェントのセッションを読み取れません。",
    contextFirst:
      "コンテキストの使用量は、ワーカーが最初に返信するとわかります。",
    modelUnknown: (reason, profile) =>
      `モデルは不明です。${reason === "unsupported" ? "Habitatはこのエージェントのセッションを読み取れません" : reason === "unnamed" ? "ワーカーのセッションにモデル名がありません" : "ワーカーのセッションが見つかっていません"}。${profile ? `プロファイルは${profile}です。` : ""}`,
    pr: (n) => `PR #${n}`,
    prState: {
      open: "オープン",
      draft: "下書き",
      closed: "クローズ",
      merged: "マージ済み",
    },
    prChecks: (passed, failed, pending) =>
      `チェック：成功${passed}件、失敗${failed}件、未完了${pending}件。`,
    prOpen: (n) => `PR #${n}をGitHubで開く。`,
  },
  facts: {
    parent: "親の会話",
    agent: "エージェント",
    profile: (profile) => ` · プロファイル ${profile}`,
    history: "履歴",
    readable: "読み取り可能",
    unsupported: "Habitatはこのエージェントの履歴を読み取れません",
    notFound: "セッションはまだ見つかっていません",
    state: "状態",
    source: "元のブランチ",
    branch: "残っているブランチ",
    worktree: "ワークツリー",
    run: "実行ID",
    model: "モデル",
    context: "コンテキスト",
    pullRequest: "プルリクエスト",
    pullRequestUrl: "プルリクエストのURL",
    unknown: "不明",
  },
  stale: "ワーカーの状態を読み取れませんでした。Habitatがもう一度確認します。",
  lastKnown: "最後に確認した状態を表示しています。",
  back: "会話に戻る",
  conversation: "ワーカーの会話",
  empty: "ワーカーの詳細はまだありません。",
  runContext: "Taskfleetからワーカーへの実行の指示",
  chain: "ワーカー",
});
