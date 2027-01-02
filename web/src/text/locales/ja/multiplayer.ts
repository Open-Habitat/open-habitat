import { formatNumber, locale } from "../../../i18n";
import { multiplayerText } from "../../multiplayer";

export default locale("ja", multiplayerText, {
  roles: {
    owner: "所有者",
    participant: "参加者",
    full_rights: "フルアクセス",
  },
  you: "自分",
  row: {
    shared: "共有の会話",
    writing: (names) => `${names}が入力中`,
    here: (names) => `${names}が閲覧中`,
    invited: (names) => `${names}を招待済み、未参加`,
    nobodyHere: "閲覧中の人はいません",
  },
  people: "会話の参加者",
  present: (n) => `${formatNumber(n)}人が閲覧中`,
  nobody: "自分のみ",
  invite: "招待",
  panelLead:
    "エージェント、モデル、割り当て、接続はあなたのものです。続行を許可するかフルアクセスを与えるまで、エージェントは参加者のメッセージにツールを使わずに返信します。",
  states: {
    invited: "招待済み、未参加",
    joined: "参加中",
    here: "閲覧中",
    typing: "入力中",
  },
  giveFull: "フルアクセスを与える",
  takeBack: "フルアクセスを取り消す",
  remove: "会話から外す",
  close: "閉じる",
  cancel: "キャンセル",
  busy: "少しお待ちください…",
  changeFailed: "変更できませんでした。現在の状態を読み込み直しました。",
  changeUncertain:
    "変更できたか確認できません。現在の状態を読み込み直しました。",
  noMembers:
    "この会話には、ほかに誰もいません。このサーバーのユーザーを招待してください。",
  confirmTitle: (name) => `${name}さんにフルアクセスを与えますか？`,
  confirmLead:
    "エージェントは、この人のメッセージに、あなたのメッセージと同じツールを使って対応するようになります。エージェントはあなたのユーザーとして動作するため、この人は次のものを、確認なしでエージェントに使わせることができます：",
  lent: [
    "このサーバーにあるあなたのファイル",
    "あなたのGitHubアカウント",
    "メールやカレンダーなど、あなたが接続したサービス",
    "Habitatに接続したあなた自身のコンピューター",
    "あなたの割り当てとAIの認証情報",
  ],
  confirmAfter:
    "フルアクセスはすぐに取り消せます。ただし、エージェントがすでに行ったことは元に戻りません。",
  confirm: "フルアクセスを与える",
  start: "ほかの人を招待",
  startFailed: "共有の会話を開始できませんでした。",
  startWithoutKey: "このサーバーでは共有の会話を使えません。",
  inviteTitle: "会話に招待",
  inviteLead:
    "招待された人に会話が見えるのは、参加してからです。続行を許可するまで、エージェントはその人にツールを使わずに返信します。割り当てと接続はあなたのものです。",
  inviteLoading: "このサーバーのユーザーを読み込んでいます…",
  inviteFailed: "ユーザーを読み込めませんでした。",
  inviteEmpty: "このサーバーにサインインしたことがある人は、ほかにいません。",
  inviteOne: "招待",
  membership: {
    none: "",
    invited: "招待済み",
    joined: "参加中",
  },
  tookBack: (name) => `${name}さんのフルアクセスを取り消しました`,
  removed: (name) => `${name}さんを会話から外しました`,
  removedNote: "この人には、もう会話が見えません。",
  runContinues:
    "進行中の実行は、次のツール呼び出しからテキストのみで続きます。",
  revocationFailed:
    "進行中の実行に取り消しを伝えられませんでした。この人の依頼で動いている場合は、停止してください。",
  stopRun: "実行を停止",
  stopRunSent: "停止を依頼しました",
  processes: "この人の依頼で起動したプロセス",
  processesNote:
    "この人のメッセージをもとに、エージェントが起動したプロセスです。停止するまで、あなたのユーザーとして動き続けます。",
  noProcesses: "この人の依頼で起動したプロセスで、実行中のものはありません。",
  processesUnread: "現在、プロセスを確認できません。再試行しています。",
  ended: "この人の依頼で起動したプロセスは、すべて終了しました。",
  unknownTitle: "実行中、起動元は不明",
  unknownNote:
    "起動した時点が、読み込んだ会話の範囲にありません。この人の依頼によるものか、自分の依頼によるものかはわかりません。",
  fromMessage: (time) => `${time}のメッセージから`,
  showMessage: "メッセージを表示",
  showOutput: "出力を表示",
  started: (time, ago) => `${time}に起動 · ${ago}`,
  printing: (ago) => `出力中 · 最後の出力は${ago}`,
  quiet: (span) => `${span}、新しい出力なし`,
  ago: (span) => `${span}前`,
  seconds: (n) => `${formatNumber(n)}秒`,
  minutes: (n) => `${formatNumber(n)}分`,
  hours: (n) => `${formatNumber(n)}時間`,
  stopAll: (n) => `${formatNumber(n)}件すべて停止`,
  leaveRunning: "実行したままにする",
  stoppedRow: "停止済み",
  exitedRow: (label) => `自然に終了 · ${label}`,
  others: (n) =>
    `ほかに実行中のプロセス（${formatNumber(n)}件）は、あなたまたはほかの人の依頼によるもので、この一覧には含まれません。`,
  leftRunning: (commands) => `実行したままにしました：${commands}`,
  show: "表示",
  reminder: (name, n) => `${name}：プロセス${formatNumber(n)}件が実行中`,
  stop: "停止",
  stopping: "停止しています",
  waitingTitle: "エージェントが停止しました：依頼にはツールが必要です",
  requester: (name) => `依頼した人：${name}`,
  waitingLead:
    "エージェントはテキストだけで返信しました。あなたのツールを使って続けてよいか決めてください。",
  allowAll: "すべて許可",
  approveEach: "1件ずつ承認",
  decline: "許可しない",
  released:
    "回答を送信しました。エージェントは、ほかの作業が終わると続行します。",
  releaseFailed: "回答を送信できませんでした。依頼はまだ待機中です。",
  approvalTitle: "エージェントにこの操作を許可しますか？",
  approvalTool: (tool) => `ツール：${tool}`,
  allow: "許可",
  deny: "許可しない",
  answers: {
    allowed: "許可しました",
    denied: "許可しませんでした",
    allow_all: "残りをすべて許可しました",
    cancelled: "キャンセル済み",
  },
  decisions: "この実行での判断",
  answerSent: "回答を送信しました",
  answerUncertain: "回答を送信できたか確認できません。",
  lines: {
    joined: (name) => `${name}さんが会話に参加しました。`,
    full_rights_given: (name) => `${name}さんにフルアクセスが与えられました。`,
    full_rights_taken: (name) =>
      `フルアクセスが取り消されました。${name}さんは参加者に戻りました。`,
    removed: (name) => `${name}さんが会話から外されました。`,
    continueTools: (name) =>
      `エージェントは、すべてのツールを使って依頼を続けます。依頼した人：${name}。`,
    continueEach: (name) =>
      `エージェントは依頼を続けます。ツール呼び出しは1件ずつ承認されます。依頼した人：${name}。`,
    declined: (name) =>
      `依頼が許可されなかったため、エージェントはこの依頼では動きません。依頼した人：${name}。`,
    processStopped: (command, name) =>
      `エージェントが依頼を受けて起動したプロセス「${command}」を停止しました。依頼した人：${name}。`,
    processStoppedYours: (owner, command) =>
      `あなたの依頼でエージェントが起動したプロセス「${command}」を、${owner}さんが停止しました。`,
    processStoppedOther: (owner, command, name) =>
      `エージェントが依頼を受けて起動したプロセス「${command}」を、${owner}さんが停止しました。依頼した人：${name}。`,
  },
  sharedWithYou: "自分への共有",
  inviteBadge: "招待",
  invitedBy: (name) => `${name}さんから会話に招待されました`,
  untitled: "無題の会話",
  inviteWhose:
    "エージェントは招待した人のもので、モデル、割り当て、接続もその人のものです。招待した人が続行を許可するかフルアクセスを与えるまで、エージェントはテキストだけで返信します。",
  inviteNothing: "会話が見えるのは、参加してからです。",
  join: "参加",
  notNow: "今はしない",
  joinFailed: "参加できませんでした。もう一度お試しください。",
  ownerLine: (name) => `所有者：${name}`,
  workspaceLine: (name) => `ワークスペース：${name}`,
  loading: "会話を開いています…",
  unavailable: "会話を表示できません",
  unavailableDetail:
    "所有者があなたを会話から外したか、会話をアーカイブした可能性があります。または、所有者のサービスが現在動いていない可能性があります。",
  hostProblem: "会話を読み込めませんでした。再試行しています。",
  retry: "再試行",
  toAll: "すべてのワークスペース",
  stripTextOnly:
    "テキストのみ：エージェントはテキストで返信します。ツールが必要な操作は、所有者の判断を待ちます。",
  stripFull:
    "フルアクセス：エージェントは、あなたのメッセージをもとにツールを使えます。",
  stripWaiting: (n) =>
    `あなたの依頼${formatNumber(n)}件が所有者の判断を待っています`,
  stripAsked: "所有者が、エージェントの操作を1件ずつ承認します。",
  stripRunning: "エージェントが作業中",
  stripStop: "ターンを停止",
  stopSent: "停止を依頼しました",
  heldTitle: "エージェントの手が空くのを待っています",
  delivering: "エージェントに渡しています",
  cancelHeld: "キャンセル",
  finishDraft: "先にメッセージ欄を空にしてください。",
  heldChangeUnconfirmed: "サーバーから変更の確認がありませんでした。",
  queuedImage: "キューにあるメッセージの画像",
  placeholder: "エージェントへのメッセージを入力",
  loadOlder: "以前のメッセージを表示",
  sendFailed:
    "メッセージを送信できませんでした。テキストはメッセージ欄に残っています。",
  sendRule:
    "メッセージは送信していません。サイトのルールにより、この会話は一時停止中です。テキストはメッセージ欄に残っています。管理者に問い合わせてください。",
  pausedBadge: "一時停止中",
  pausedTitle: "共有の会話は一時停止中です",
  pausedDetail:
    "管理者がこのサーバーの共有の会話をオフにしました。招待と会話は残っています。もう一度許可されると、会話に戻れます。",
  startRule:
    "管理者が共有の会話をオフにしています。自分の会話では引き続き作業できます。",
  ruleOff:
    "管理者が共有の会話をオフにしました。現在、ほかの人にはこの会話が見えず、新しく招待することもできません。参加者は一覧に残り、外すこともできます。あなたはこの会話を続けられます。",
  ruleTalk:
    "管理者は、共有の会話で話すことだけを許可しています。フルアクセスは一時停止中で、エージェントは参加者のメッセージにツールを使わずに返信します。",
  fullPaused: "フルアクセス、一時停止中",
  liveLost: "接続が切れました。会話を読み込み直しています。",
});
