import { locale } from "../../../i18n";
import { commandRunText } from "../../commandRun";

export default locale("ja", commandRunText, {
  label: "自分 · コマンド",
  stopping: "停止しています…",
  held: "エージェントの起動を待っています",
  running: (time) => (time ? `実行中 ${time}` : "実行中"),
  cancelled: "停止しました",
  exitCode: (code) => `終了コード ${code}`,
  done: "完了",
  failed: "失敗",
  notStarted: "未実行",
  unknown: "結果不明",
  notStartedNote:
    "コマンドは実行していません。あとで実行されることもありません。",
  uncertainNote:
    "結果が出る前に接続が切れたか、エージェントが終了しました。コマンドは再実行されません。",
  waitingOutput: "出力を待っています…",
  noOutput: "（出力なし）",
});
