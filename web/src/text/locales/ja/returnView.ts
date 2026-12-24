import { locale } from "../../../i18n";
import { returnViewText } from "../../returnView";

export default locale("ja", returnViewText, {
  inTerminal: "ターミナルで実行中",
  processRunning: "プロセスを実行中",
  historyUnchecked: "履歴を確認できませんでした",
  historyUnreadable: "履歴を読み取れません",
  new: "新着",
  readOnly: "読み取り専用",
  heading: "前回の続きから",
  intro:
    "ブラウザのウィンドウを閉じても、実行中のエージェントは停止しません。会話を開くと、エージェントを起動せずに履歴を表示します。ブラウザのセッションを操作できるかどうかは、その時点の状態によります。",
  waitingForYou: "返答待ち",
  running: "実行中",
  conversations: "会話",
  otherConversations: "ほかの会話",
  emptyWorkspace: "このワークスペースにはまだ会話がありません。",
  empty:
    "表示できる会話はまだありません。左側でワークスペースを選んでください。",
});
