import { locale } from "../../../i18n";
import { composerText } from "../../composer";

export default locale("ja", composerText, {
  modes: {
    steer: {
      label: "途中で指示",
      shortcutLabel: "途中で指示",
      queued: "途中で指示",
      long: "エージェントは作業のステップの合間にメッセージを受け取ります",
    },
    follow_up: {
      label: "完了後に送信",
      shortcutLabel: "完了後に送信",
      queued: "完了後に送信",
      long: "エージェントのターンが終わるとメッセージを送信します",
    },
  },
  followUpShort: "完了後",
  sources: {
    skill: "スキル",
    prompt: "テンプレート",
    extension: "拡張機能",
  },
  scopes: {
    user: "個人用",
    project: "プロジェクト",
    builtin: "エージェント",
    temporary: "セッション",
  },
  browserGroup: "ブラウザ · すぐに実行",
  commandAlone: (name) =>
    name === "compact"
      ? "/compactは添付ファイルなしで実行してください。"
      : `/${name}は添付ファイルやほかのテキストなしで実行してください。`,
  browserTag: "ブラウザ",
  agentAtStart: "エージェント · メッセージの先頭に追加し、送信時に実行",
  agentMention: "エージェント · テキストとして記載",
  agent: "エージェント",
  commandsFailed:
    "エージェントのコマンドを読み込めませんでした。コマンドを直接入力してください。",
  commandsLoading:
    "ワークスペースからエージェントのコマンドとスキルを読み込んでいます…",
  files: "ファイル",
  filesFailed: "現在、ファイルの一覧を読み込めません。",
  filesLoading: "ファイルを読み込んでいます…",
  matches: "検索結果",
  changed: "変更あり",
  idlePlaceholder: "エージェントへのメッセージ…",
  tooManyFiles: (count) =>
    `添付ファイルが${count}個になります。1件のメッセージに添付できるのは30個までです。選んだファイルは添付していません。数を減らすか、一部を別のメッセージで送信してください。`,
  uploadFailed: "添付ファイルを保存できませんでした。",
  dismissNotice: "お知らせを閉じる",
  dismissAttachmentRefusal: "添付ファイルのお知らせを閉じる",
  previousRunning:
    "前のコマンドがまだ実行中です。先にそのコマンドを停止してください。",
  terminalOnly: (name) =>
    `/${name}はエージェントのターミナルメニューを使うため、ブラウザからは実行できません。`,
  stopAgent: "エージェントを停止",
  stopAgentTip: "エージェントの作業を今すぐ停止（メッセージ欄でEsc）",
  stopCommand: (command) => `コマンド${command}を停止`,
  stopCommandTip: (command) => `コマンド${command}を停止（メッセージ欄でEsc）`,
  stopUnsent: "停止：メッセージは送信しません",
  skillsUnchecked:
    "スキルを確認できませんでした。メッセージは送信していません。もう一度お試しください。",
  notSent: (reason) => `メッセージは送信していません：${reason}`,
  run: "実行",
  send: "送信",
  stillRunning: "前のコマンドがまだ実行中です",
  runIn: (workspace) => `${workspace}でコマンドを実行（Enter）`,
  workingTip: (mode, long, alt, other) =>
    `${mode}：${long}（Enter）。${alt}+Enter：${other}。`,
  dictateAndSend: "音声入力を終えて送信",
  sendTip: "送信（Enter）",
  commandsAndSkills: "コマンドとスキル",
  mentionCommand:
    "コマンドを記載：エージェントがコマンドを実行するのは、メッセージの先頭にある場合だけです",
  filesToCommand: "ファイル · パスとしてコマンドに追加",
  filesIn: (workspace) => `ファイル · ${workspace}`,
  noMatches: (query) =>
    query
      ? `「${query}」に一致するものはありません。`
      : "一致するものはありません。",
  waitingForAgent: "エージェントを待っています",
  restoreTip:
    "エージェントのキューからメッセージを取り出し、編集できるようにメッセージ欄へ戻します（空のメッセージ欄で↑を押しても実行できます）。「途中で指示」ですでに届いたメッセージは取り消せません。",
  restore: "メッセージ欄に戻す",
  atNextStep: "次のステップで",
  messageQueue: "メッセージのキュー",
  steeringUndelivered:
    "まだ届いていません。もう一度送信する前に、キューのメッセージをメッセージ欄に戻してください。",
  whenTurnEnds: "ターンの終了後",
  queueUnknown: "キューの状態は不明です",
  commandIn: (workspace) => <>{workspace}で実行するコマンド</>,
  onlyForYou: "自分だけに表示、エージェントには見えません",
  agentSeesOutput: "出力はエージェントにも見えます",
  commands: "コマンド",
  file: "ファイル",
  steerPlaceholder: "作業中のエージェントに指示",
  followUpPlaceholder: "作業完了後にエージェントがすることを入力",
  workingPlaceholder: (instruction, alt, mode) =>
    `${instruction}… · ${alt}+Enter：${mode}`,
  modeLabel: (mode, other) => `メッセージの送り方：${mode}。切り替え：${other}`,
  modeTip: (mode, long, alt) =>
    `${mode}：${long}。クリックで切り替え。${alt}+Enterなら今回だけもう一方の方法で送信します。`,
  waitingForStart: "エージェントの起動を待っています",
  commandRunning: "コマンドを実行中",
  waiting: "待機中",
  writeMessage: "メッセージを入力",
  savingAttachment: "添付ファイルを保存しています…",
  messageToAgent: "エージェントへのメッセージ",
  stopping: "停止しています…",
  stopUncertain: "作業が終了したかどうか不明です。状態を確認してください。",
  stopRejected:
    "停止は受け付けられませんでした。エージェントは作業を続けています。",
  rejectedTitle: "メッセージは受け付けられませんでした",
  rejectedDetail:
    "テキストは残っています。原因を解消してから、必要であればもう一度送信してください。",
});
