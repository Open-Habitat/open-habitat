import { locale } from "../../../i18n";
import { historyViewText } from "../../historyView";

export default locale("ja", historyViewText, {
  turnFailures: {
    provider_transcript_damaged:
      "Claude接続が独自に持つ会話のコピーが破損していました。書き込み中にディスクがいっぱいになった場合などに起こります。メッセージは処理されていません。もう一度送信してください。コピーは会話の履歴から作り直されます。履歴は無事です。",
    key_proxy_down:
      "サーバーのキーサービスが動いていません。メッセージは処理されていません。管理者にキーサービスの起動を依頼してから、もう一度送信してください。",
    server_model_key_refused:
      "このサーバーに保管されているモデルのキーを、AIプロバイダーが受け付けませんでした。この会話で自分のAnthropicキーを使っている場合は、「設定 › AI」で、ワークスペースに限定したキーに替えてください。それ以外の場合は、管理者に連絡してください。",
  },
  unclassifiedFailure: "ターンがエラーで終了しました。",
  providerLimit: (route) => `使用上限に達しました：${route}`,
  unknownProviderLimit: "AIプロバイダーの使用上限に達しました",
  providerLimitReset: (at) => `使用上限のリセット：${at}`,
  providerLimitClockReset: (time, zone) =>
    zone
      ? `使用上限は${time}（${zone}）にリセットされます。日付は不明です。`
      : `使用上限は${time}にリセットされます。日付とタイムゾーンは不明です。`,
  providerUsageWarning: (route, window, percent) =>
    `${route} · ${window} · 使用上限の${percent}%を使用済み`,
  usageWindow: (window) =>
    window === "five_hour"
      ? "5時間枠"
      : window === "seven_day"
        ? "7日間枠"
        : window,
  loading: "読み込んでいます…",
  loadMoreBlock: "ブロックの続きを読み込む",
  loadBlock: "ブロックの内容を読み込む",
  blockFailed: "ブロックの内容を取得できませんでした",
  blockFailedDetail:
    "元のデータが変わった可能性があります。履歴を更新してください。",
  processEntryMissing: "プロセスの記録を取得できませんでした。",
  previewEdge: (tool) => `${tool} · プレビューの位置`,
  head: "先頭",
  tail: "末尾",
  tailMissing:
    "末尾はまだ取得できません。読み込み済みの先頭部分を表示しています。",
  previewEnds: "プレビューはここまでです · 続きは元のブロックを読み込んで表示",
  image: (type) => `画像 · ${type}`,
  unknownFormat: "形式不明",
  imageAlt: "エージェントのメッセージの画像",
  picturesCollapsed: (count, size) => `画像${count}枚、合計${size}`,
  picturesCollapsedDetail: "画像は開いたときに初めて、1枚ずつ読み込まれます。",
  openPictures: "画像を開く",
  tool: "ツール",
  toolArguments: (tool) => `${tool} · 引数`,
  unknownBlock: "不明なコンテンツブロック（内容は表示しません）",
  commandFailed:
    "コマンドの内容を取得できませんでした。履歴を更新してください。",
  commandPreviewEnds: "コマンドのプレビューはここまでです。",
  fileFailed: "ファイルの詳細を取得できませんでした。履歴を更新してください。",
  latestUpdate: "最新の更新",
  result: "結果",
  localCommand: "自分 · ローカルコマンド",
  command: "コマンド",
  noOutput: "（出力なし）",
  outputTruncated:
    "エージェントがローカルコマンドの出力を途中で切りました · 取得できる部分を表示しています",
  markers: {
    compaction: "会話を圧縮しました",
    context_edit: "コンテキストを編集しました",
    branch_summary: "分岐の要約",
    label: "ラベル",
  },
  agentMarker: "エージェントのマーカー",
  processNotice: "プロセスのお知らせ",
  extensionMessage: "拡張機能のメッセージ",
  noticeContent: "お知らせの内容",
  agentEvent: "エージェントのイベント",
  unsupported: (type) => `未対応の内容 · ${type}`,
  unknownType: "不明",
  previewEndsShort: "プレビューはここまでです",
  collapseOutput: "出力を折りたたむ",
  showOutput: "読み込み済みの出力をすべて表示",
  writerRunning: "この会話に書き込むプロセスが実行中です。",
  processUnconfirmed: "プロセスの状態を確認できませんでした。",
  notRunning: "停止中",
  running: "実行中",
  processUnknown: "プロセスの状態は不明",
  readOnly: "読み取り専用",
  workspace: "ワークスペース",
  unknown: "不明",
  model: "モデル",
  thinking: "思考レベル",
  control: "操作",
  started: "開始",
  nativeId: "ネイティブID",
  restoreUnavailable: "履歴と接続を確認できるまで、復元は利用できません。",
  loadOlder: "以前の履歴を読み込む",
  cutOff: "会話の末尾が途切れています",
  cutOffDetail:
    "完全に保存されたメッセージを表示しています。元のファイルは変更していません。新しい会話で続けられます。",
  empty: "ネイティブの履歴にはまだメッセージがありません。",
  unavailable: "履歴を読み込めません",
  unavailableDetail:
    "元のデータが見つからないか、破損しているか、読み取り中に変更されました。表示を更新してください。",
  recapNeedsContinue: "要約を作成するには、会話を続行する必要があります。",
  writerBlocks: "続行できません：この会話にはほかのプロセスが書き込み中です。",
  unproven: "続行できるかどうか確認できませんでした。更新してください。",
  notFromBrowser: "この会話はブラウザから操作できません。",
  newConversation: "新しい会話",
});
