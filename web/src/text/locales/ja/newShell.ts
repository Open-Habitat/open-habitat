import { locale } from "../../../i18n";
import { newShellText } from "../../newShell";

export default locale("ja", newShellText, {
  places: {
    group: "場所",
    spaces: "ワークスペース",
    shares: "成果物",
    schedules: "予定",
    browser: "ブラウザ",
    resources: "接続先",
    search: "検索",
    searchSaid: "会話を検索",
  },
  first: {
    title: "何をしたいですか？",
    body: "自分の言葉で書いてください。最初の用事でワークスペースmuistiinpanotが作られます。",
    failed:
      "ワークスペースを作成できませんでした。メッセージは入力欄に残っています。",
  },
  page: {
    title: "ワークスペース",
    summary: (waiting, running) =>
      `${waiting ? `${waiting}件が対応を待っています` : "待っているものはありません"}${running ? ` · ${running}件が実行中` : ""}`,
    addWorkspace: "新しいワークスペース",
    archive: "アーカイブ",
    archiveJump: "アーカイブへ移動",
    waitingSection: "対応を待っています",
    newWaiting: (n) => `${n}件の新しい待ち`,
    showNew: "表示",
    next: "次",
    allWorkspaces: "すべてのワークスペース",
    workspaceWaiting: (n) => `${n}件待ち`,
    workspaceRunning: "実行中",
    workspaceNew: "新規",
    usedMinutes: (n) => `${n}分`,
    usedHours: (n) => `${n}時間`,
    usedDays: (n) => `${n}日`,
    usedWeeks: (n) => `${n}週`,
    usedMonths: (n) => `${n}か月`,
    startIn: (name) => `${name}で新しい会話`,
    hidden: "非表示",
    hiddenNote: "非表示",
    restore: "戻す",
    restoreWorkspace: (name) => `${name}を戻す`,
    archiveHeading: "アーカイブ",
    over: (n) => `${n}件超`,
    searchLabel: "会話を検索",
    searchPlaceholder: "会話を検索",
    clearSearch: "検索を消去",
    workspaceFilter: "ワークスペース",
    allWorkspaceOptions: "すべてのワークスペース",
    workspaceOption: (name, count, hidden) =>
      `${name} · ${count}${hidden ? "（非表示）" : ""}`,
    archivePartial:
      "アーカイブを最後まで読み込めませんでした。古い会話はここや検索から欠ける場合があります。",
    readAgain: "再読み込み",
    archiveEmpty:
      "アーカイブは空です。アーカイブした会話は、すべてのワークスペースからここに表示されます。",
    archiveEmptyWorkspace: (name) =>
      `ワークスペース${name}にアーカイブした会話はありません。`,
    foundOpen: "開いている会話",
    foundArchive: "アーカイブ",
    noResults: (query, workspace) =>
      workspace
        ? `一致なし：${workspace}の「${query}」。短い語かすべてのワークスペースで試してください。`
        : `一致なし：「${query}」。短い語で試してください。`,
    showOlder: "古いものを表示",
    showMore: "さらに表示",
    restored: "戻しました。開いている会話にあります",
    today: "今日",
    yesterday: "昨日",
    thisWeek: "今週",
    lastWeek: "先週",
    earlierInMonth: (month) => `${month}の前半`,
    monthYear: (month, year) => (year ? `${year}年${month}` : month),
    archivedSaid: "アーカイブ済み",
    restoredSaid: "戻しました",
    searchBuilding: "検索中…",
    searchFailed: "検索できませんでした。",
    noWorkspaces: "ワークスペースはまだありません",
    noWorkspacesDetail:
      "ワークスペースは、エージェントがあることを行うフォルダです。ファイルと会話が一緒に残ります。",
    addFirst: "最初のワークスペースを追加",
  },
});
