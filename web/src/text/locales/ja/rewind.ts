import { locale } from "../../../i18n";
import { rewindText } from "../../rewind";

const messages = (n: number) => `自分のメッセージ${n}件`;
const replies = (n: number) => `返信${n}件`;
const files = (n: number) => `ファイル${n}個`;

export default locale("ja", rewindText, {
  menuLabel: "メッセージの操作",
  menuItem: "ここに戻る…",
  menuItemDesc: "会話、ファイル、またはその両方",
  sheetLabel: "ここに戻る",
  title: (time) =>
    time ? `${time}に送ったメッセージの前に戻る` : "自分のメッセージの前に戻る",
  close: "閉じる",
  conversation: "会話",
  files: "ファイル",
  counted: (own, rep) =>
    own + rep ? `${messages(own)}と${replies(rep)}` : "メッセージなし",
  aside: (own, rep) =>
    own + rep
      ? `${messages(own)}と${replies(rep)}は「以前の続き」として残ります`
      : "「以前の続き」に移るメッセージはありません",
  continues: "そのまま続きます",
  restoring: (n) => `${files(n)}を復元`,
  staying: (n) => `${files(n)}はそのまま`,
  noChanges: "これ以降、エージェントが変更したファイルはありません",
  noCopies: "このメッセージの時点のコピーはありません",
  reading: "読み取っています…",
  readFailed: "詳細を読み取れませんでした。会話を戻すことはできます。",
  commandsStay: "コマンドだけで変更されたファイルは、そのまま残ります。",
  restoreWarning:
    "これらのファイルにあとから加えた変更は、自分で加えたものも含めてすべて上書きされます。復元を元に戻せるように、現在の内容を先に保存します。",
  showFiles: "ファイルを表示",
  hideFiles: "ファイルを隠す",
  created: "新規",
  deleted: "削除",
  more: (n) => `ほか${n}個`,
  stays: "そのまま",
  committedTag: "コミット済み",
  committed: (names, more) =>
    `コミット済み：${names.join("、")}${more ? `、ほか${more}個` : ""}。復元してもコミットは取り消されないため、復元後、これらのファイルは未コミットの変更として表示されます。`,
  unreadable: (n) => `${files(n)}を読み取れませんでした`,
  busy: "エージェントが作業中です。先にエージェントを停止します。",
  cancel: "キャンセル",
  chooseOne: "少なくとも1つ選んでください",
  goFiles: "ファイルを復元",
  goBoth: "戻って復元",
  goConversation: "ここに戻る",
  stopAndReturn: "停止して戻る",
  stopAndRestore: "停止して復元",
  earlier: "以前の続き",
  restoredNote: (n) => ` · ${files(n)}を復元済み`,
  show: "表示",
  hide: "隠す",
  agentDoesNotSee: "エージェントにはこの続きは見えません。",
  filesReturn:
    "この続きでのファイルの変更は取り消されています。ここから続けると、変更も戻ります。",
  canContinue: "ここから続けられます。",
  branchLoading: "続きを読み取っています…",
  branchFailed: "続きを読み取れませんでした。",
  branchEmpty: "この続きにはメッセージがありませんでした。",
  branchPartial: "この続きの最も新しい部分を表示しています。",
  continueThis: "この続きから再開",
  alsoFiles: "この続きのファイルも復元",
  alsoFilesHint: "ファイルは、前回の復元の直前に保存した状態に戻ります",
  filesRestored: (n, time) =>
    `${files(n)}を${time ? `${time}に送ったメッセージの前の状態に` : ""}復元しました。`,
  conversationContinues:
    "会話はそのまま続きます。復元したことはエージェントに伝えました。",
  undo: "復元を元に戻す",
  undone:
    "ファイルの復元を元に戻しました。復元前の内容に戻っています。エージェントにも伝えました。",
  fileErrors: (n) => `${files(n)}を復元できませんでした。`,
  failed: {
    turn_running: "エージェントが作業を始めました。もう一度選んでください。",
    queued:
      "エージェントのキューにメッセージがあります。エージェントが受け取るまで待つか、先にキャンセルしてください。",
    busy: "前回の戻る操作がまだ終わっていません。",
    no_checkpoint: "このメッセージの時点のファイルのコピーがありません。",
    not_switchable: "この続きには戻れません。",
    already_undone: "復元はすでに元に戻しています。",
    cancelled: "戻る操作が中断されました。何も変更していません。",
    not_found: "その時点は、もうこの会話にありません。",
    unavailable: "今回は戻れませんでした。",
    uncertain:
      "戻る操作が実行されたかどうか不明です。もう一度試す前に、会話を確認してください。",
    login: "もう一度サインインしてから、お試しください。",
    start: "戻るためにエージェントを起動しようとしましたが、できませんでした。",
  },
});
