import { locale } from "../../../i18n";
import { browserConversationText } from "../../browserConversation";

export default locale("ja", browserConversationText, {
  archiveAfterTurnFailed: "会話はアーカイブされませんでした",
  archiveAfterTurnReason: (reason) => {
    const reasons: Record<string, string> = {
      interrupted:
        "アーカイブの前にHabitatが再起動したか、会話が停止しました。",
      question: "会話に未回答の質問が残っています。",
      agreement: "作業の停止や共有の終了には同意が必要です。",
      wake: "この会話には予定された再開があります。",
      unverified: "会話の状態を確認できませんでした。",
      stop: "会話が停止したことを確認できませんでした。",
      commit: "アーカイブを保存できませんでした。",
      busy: "会話は処理中で、アーカイブできませんでした。",
      reply: "回答が最後まで保存されたことを確認できませんでした。",
    };
    return reasons[reason] ?? "Habitatはアーカイブを完了できませんでした。";
  },
  dismissNotice: "閉じる",
  storageFull: "ストレージがいっぱいです",
  storageFullDetail:
    "エージェントは会話を保存できないため、作業できません。自分で空き容量を増やしてください。ゴミ箱を空にするか、ワークスペースを削除してからゴミ箱からも削除します。そのあとの整理はエージェントに頼めます。",
  storageOpen: "ストレージとゴミ箱",
  modelUnknown: "モデル不明",
  attention: (title) => `エージェントへの対応が必要です · ${title}`,
  resting: "エージェントは休止中です。入力を始めると再開します。",
  waitTurn: "エージェントのターンが終わるまでお待ちください。",
  archived: "メッセージを送信する前に、会話をアーカイブから復元してください。",
  archiveUnknown: "アーカイブの状態を確認できません。情報を更新してください。",
  chooseOtherModel: "新しい会話のモデル選択で、別のモデルを選んでください。",
  serverLost: "サーバーとの接続が切れました。下書きは残ります。",
  statusStale:
    "状態の情報が古くなっています。送信する前に、会話の状態を確認してください。",
  waitIdleUncertain:
    "エージェントの状態をまだ確認できていません。しばらくしてからもう一度お試しください。",
  waitIdle: "エージェントの待機状態が確認されるまでお待ちください。",
  waitConfirmed: "状態が確認されるまでお待ちください。",
  bashRefused:
    "コマンドは実行していません。前のコマンドがまだ実行中の可能性があります。状態を確認してください。",
  bashUncertain:
    "コマンドの結果を確認できません。状態を確認してください。コマンドは再実行されません。",
  bashStopUncertain:
    "コマンドを停止できたか確認できません。状態を確認してください。停止の要求は再送信されません。",
  bashNotStarted: (command) =>
    `コマンド「${command}」は実行していません。エージェントが起動しなかったか、コマンドが取り消されました。`,
  bashUnknown: (command) =>
    `コマンド「${command}」の結果は不明です。コマンドは再実行されません。`,
  tool: "ツール",
  bashRunning: "ローカルコマンドの出力 · 実行中",
  bashOutput: "ローカルコマンドの出力",
  extensionNotice: "拡張機能からのお知らせ",
  agentStatus: "エージェントの状態",
  modelRetry: "もう一度返信を取得しています。",
  runs: (tool) => `${tool}を実行中`,
  thinking: "考えています",
  replying: "返信中",
  conversations: "エージェントとの会話",
  agent: "エージェント",
  actions: "エージェントとの会話の操作",
  startNew: "エージェントとの新しい会話を開始",
  chooseModelFirst: "新しい会話を開始する前に、別のモデルを選んでください。",
  sessionUnconfirmed: "サインインの状態を確認できませんでした。",
  sessionLoading: "サインインの状態を確認しています。",
  createUncertain: "前の会話を作成できたか確認できません。",
  creating: "作成しています。",
  serverLostShort: "サーバーとの接続が切れました。",
  loading: "会話を読み込んでいます…",
  awaitingArchive: "アーカイブの状態の確認を待っています。",
  loadingArchive: "アーカイブの状態を読み込んでいます。",
  newConversation: "新しい会話",
  noControl: "操作できません。",
  rests: "休止中",
  modelSettings: "既定のモデルの設定",
  workspace: "ワークスペース",
  worktree: "ワークツリー",
  branch: "ブランチ",
  unknown: "不明",
  model: "モデル",
  agentDefault: "エージェントの既定",
  thinkingLevel: "思考レベル",
  control: "操作",
  browserControl: "ブラウザから操作",
  notAvailable: "利用できません",
  started: "開始",
  nativeId: "ネイティブID",
  controlUnavailable: "操作できません",
  conversation: "会話",
  loadOlder: "以前の履歴を読み込む",
  cutOff: "会話の末尾が途切れています",
  cutOffDetail:
    "完全に保存されたメッセージを表示しています。元のファイルは変更していません。新しい会話で続けられます。",
  sending: "送信中",
  questionStale:
    "? 要求が古くなっているか、届いたかどうか確認できません。状態を確認してください。",
  questionUncertain:
    "? エージェントが要求を処理したか不明です。もう一度送信しないでください。",
  stale: "会話の状態が古くなっています",
  staleDetail:
    "最後に確認できた履歴を表示しています。エージェントに指示する前に、状態を確認してください。",
  check: "状態を確認",
  missed: "受信できなかったイベントがあります",
  missedDetail:
    "最新のライブイベントに抜けがあります。ネイティブの履歴を確認してください。",
  eventsBeforeHistory:
    "エージェントのイベントを受信しました。履歴を待っています。",
  modelUnsupported: "選んだ言語モデルは利用できません",
  chooseModel: "別のモデルを選択",
  modelUnsupportedDetail:
    "選んだモデルはこのChatGPTアカウントでは使えないと、エージェントから報告がありました。別のモデルを選んで、新しい会話を開始してください。メッセージは再送信されません。下書きは残ります。",
  recheck: "会話の状態を確認",
  sendUncertain: "エージェントがメッセージを受け取ったか不明です",
  openingResend: "再送する",
  openingRemove: "送信記録を削除",
  openingOtherTab:
    "送信したタブを使うか、そのタブを閉じてここでもう一度お試しください。",
  openingMayHaveArrived:
    "すでに届いている可能性があります。再送すると重複することがあります。削除しても届いたメッセージは取り消せません。",
  sendUncertainDetail: (inField) =>
    `${inField ? "テキストはメッセージ欄にあります。" : ""}エージェントが受け取っていないと確認できた場合は、自動で1回だけ再送信します。それ以外の場合は再送信しません。メッセージが会話に表示されると、このお知らせは消えます。`,
  sendUncertainHeld: (inField) =>
    `${inField ? "テキストはメッセージ欄にあります。" : ""}自動では再送信されません。メッセージが会話に表示されると、このお知らせは消えます。`,
  sendUncertainFailed:
    "送信中に接続が切れました。接続が戻ると状態を確認します。メッセージを再送信するのは、エージェントが受け取っていないと確認できた場合だけです。",
  sendStillUnknown: (time, inField) =>
    `${time}に確認：メッセージは会話に表示されておらず、エージェントが受け取っていないことも確認できていません。${inField ? "テキストはメッセージ欄にあります。" : ""}`,
  rechecking: "確認しています",
  historyUnavailable: "履歴を読み込めません",
  historyUnavailableDetail:
    "この会話の保存済みの履歴を読み取れませんでした。失われたものはありません。自動でもう一度読み取ります。",
  historyStillUnavailable: (time) =>
    `${time}に確認：履歴はまだ読み取れません。失われたものはなく、読み取りの再試行を続けています。解消しない場合は、管理者に連絡してください。`,
  historyCut: "保存中にストレージの空きがなくなりました",
  historyCutDetail:
    "エージェントがこの会話を保存しているときにストレージがいっぱいになり、メッセージの1件が途中で切れました。そのため、この会話はブラウザでは読めなくなりました。元のファイルは変更していません。再発を防ぐため、空き容量を増やすか、管理者に容量の追加を依頼してから、新しい会話で続けてください。",
  historyUnavailableSend: (inField) =>
    `そのため、エージェントが最後のメッセージを受け取ったかどうかも不明です。自動では再送信されません。${inField ? "テキストはメッセージ欄にあります。" : ""}`,
  wakePlaceholder: "入力するとエージェントが再開します…",
  wakeWaitPlaceholder: "待っていた作業が終わるとエージェントが起動します…",
  undeliveredKept: "現在、処理できませんでした。メッセージは残っています。",
  keptNotSent: (reason) =>
    `メッセージは送信していません：${reason}テキストはメッセージ欄に戻しました。`,
  outboxFirst:
    "メッセージは送信していません。先に入力したメッセージがまだ送信待ちで、追い越して送信することはできません。送信待ちがなくなってから、もう一度お試しください。",
});
