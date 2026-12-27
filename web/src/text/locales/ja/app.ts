import { locale } from "../../../i18n";
import { appText } from "../../app";

export default locale("ja", appText, {
  conversationUncertain: "会話の状態を確認できませんでした",
  conversationMissing: "会話が見つかりません",
  checkAgain: "もう一度確認",
  chooseAnother: "別の会話を選択",
  conversationUncertainDetail:
    "一部の情報を取得できませんでした。会話がなくなったとはまだ言えません。",
  conversationMissingDetail:
    "自分のワークスペースにありません。ワークスペースに戻るか、もう一度確認してください。",
  retry: "再試行",
  allWorkspaces: "すべてのワークスペース",
  catalogPartialTitle: "一部のワークスペースを確認できませんでした",
  catalogPartialDetail:
    "一部のワークスペースを確認できませんでした。見つかったものだけを表示しています。あとで更新してみてください。",
  targetUncertain: "対象の状態を確認できません",
  targetMissing: "対象が見つからなくなりました",
  targetUncertainDetail:
    "一部のワークスペースを確認できませんでした。取得した情報に、このワークスペースはありませんでした。もう一度お試しください。",
  targetMissingDetail:
    "このワークスペースは見つからなくなりました。別のワークスペースを選べます。",
  whatNow: "次にできること",
  archiveIncompleteTitle: "アーカイブの一部を確認できませんでした",
  archiveMarksUnread:
    "会話のアーカイブ情報を読み込めませんでした。どの会話がアーカイブされているかを表示できません。",
  archiveHistoryUnread:
    "一部の会話で、エージェントの履歴がないか、読み込めませんでした。アーカイブに表示されない会話があるかもしれません。",
  refreshData: "更新してください。",
  catalogMissingTitle: "ワークスペースのフォルダが見つかりません",
  catalogMissingDetail:
    "ワークスペースのフォルダが見つかりませんでした。作成したばかりの場合は、更新してみてください。",
  workspacesPartialTitle: "ワークスペースを確認できませんでした",
  workspacesPartialDetail:
    "一部のワークスペースを確認できませんでした。見つかったものだけを表示しています。",
  workspacesEmptyTitle: "まだワークスペースがありません",
  workspacesEmptyDetail:
    "ワークスペースのフォルダに、表示できるワークスペースはまだありません。作成したばかりの場合は、更新してください。",
  refreshAction: "更新",
  settings: "設定",
  newWorkspace: "新しいワークスペース",
  home: "ホーム",
  closeRefused: (reason) =>
    `閉じていません：${reason}会話に内容があるかもしれません。`,
  closeReverted:
    "会話を閉じたことが保存されませんでした。会話は一覧に残っています。",
  hideWorkspaceRefused: (reason) =>
    `非表示にしていません：${reason}ワークスペースを再び表示しています。`,
  restoreRefused: (reason) => `復元していません：${reason}`,
  hideWorkspaceReverted:
    "非表示の設定が保存されませんでした。ワークスペースを再び表示しています。",
  restoreWorkspaceReverted:
    "再表示の設定が保存されませんでした。ワークスペースは非表示のままです。",
  renameRefused: (reason) => `名前を変更していません：${reason}`,
  turnRefused: (reason) => `移していません：${reason}`,
  renameReverted: "新しい名前が保存されませんでした。前の名前に戻しました。",
  archiveConversationRefused: (reason) =>
    `アーカイブしていません：${reason}会話を一覧に戻しました。`,
  archiveStale:
    "会話の状態が変わりました。ページを再読み込みし、まだ操作できる場合はもう一度お試しください。",
  archiveHandoffPending:
    "引き継ぎがまだ終わっていません。しばらくお待ちください。前の会話が開いたままの場合は、もう一度アーカイブしてください。",
  archiveConversationReverted:
    "アーカイブが保存されませんでした。会話は一覧に残っています。",
  restoreConversationReverted:
    "復元が保存されませんでした。会話はアーカイブに残っています。",
  createNeedsConnection: "新しい会話を始める前に、接続を更新してください。",
  createPending: "会話を開始しています。",
  createUncertain:
    "会話を開始できたか確認できません。やり直す前に、会話の一覧とエージェント側の履歴を確認してください。",
  loadingDefaultAgent: "既定のエージェントを読み込んでいます。",
  modelsUnconfirmed:
    "エージェントのモデル一覧を確認できませんでした。サインインを確認してください。",
  createRefused: (reason) => `新しい会話は開始していません：${reason}`,
  createUncertainNoResend:
    "会話を開始できたか確認できません。やり直す前に状況を確認してください。要求は自動では再送信されません。",
  createSessionUnconfirmed:
    "セッションを確認できませんでした。何も送信していません。",
  firstMessageBindingFailed:
    "会話は作成されましたが、保存容量が不足しているため、メッセージはこのブラウザで送信待ちです。空き容量を確保してから、もう一度確認してください。",
  closing: "閉じています…",
  archiveUnavailable: "アーカイブは利用できません。",
  closingInProgress: "閉じる処理の途中です。",
  archiveStateUnconfirmed: "アーカイブの状態を確認できません。",
  writerRunning: "この会話に書き込むプロセスが実行中です。",
  waitBackgroundAndTurn:
    "バックグラウンド処理とエージェントのターンが終わるまでお待ちください。",
  waitTurn: "エージェントのターンが終わるまでお待ちください。",
  processUnconfirmed: "プロセスの状態を確認できませんでした。",
  renameUnavailable: "名前の変更は利用できません。",
  conversationNotFound: "会話が見つかりません。",
  closeFailed: "閉じることができませんでした",
  archiveChangeFailed: "アーカイブは変更されていません",
  workspaceNeedsConnection:
    "ワークスペースを作成する前に、接続の確認が必要です。",
  serverReadOnly: "サーバーは読み取り専用です。",
  workspacesUnchecked:
    "ワークスペースを確認できませんでした。ワークスペースを作成する前に更新してください。",
  checkCreation: "開始できたか確認",
  creationUnconfirmed:
    "会話を開始できたか確認できません。会話の一覧とエージェント側の履歴を確認してください。",
  dismissNotice: "お知らせを閉じる",
  archive: "アーカイブ",
  workspaceArchive: "ワークスペースのアーカイブ",
  archiveMarksUnreadRefresh:
    "会話のアーカイブ情報を読み込めませんでした。どの会話がアーカイブされているかを表示できません。更新してください。",
  archiveMaybeIncomplete:
    "アーカイブに抜けがあるかもしれません。一部の会話で、エージェントの履歴がないか、読み込めませんでした。表示されない会話があるかもしれません。更新してください。",
  historyUnreadable: "履歴を読み取れません。",
  historyUnconfirmed: "履歴を確認できませんでした",
  restoreNeedsConnection: "復元する前に接続を更新してください",
  loadingCatalog: "一覧を読み込んでいます",
  railCreateUncertain: "会話を開始できたか確認できません",
  disconnected: "接続が切れています。",
  readOnly: "読み取り専用です。",
});
