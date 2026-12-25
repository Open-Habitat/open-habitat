import { locale } from "../../../i18n";
import { processTrayText } from "../../processTray";

export default locale("ja", processTrayText, {
  notice: {
    error: "操作に失敗しました。",
    timeout: "プロセスが停止しませんでした。強制終了できます。",
    waitStopped:
      "待機を停止しました。ワーカーは作業を続け、エージェントには通知されません。",
    stopped: "プロセスを停止しました。エージェントには通知されません。",
    cleared: "終了したプロセスとそのログを削除しました。履歴は残ります。",
    stale:
      "プロセスの所有者が変わりました。情報を更新しています。操作は再実行していません。",
    failed: "操作に失敗しました。状態を確認してください。",
  },
  process: "プロセス",
  processNamed: (name) => `プロセス「${name}」`,
  code: (n) => ` · 終了コード${n}`,
  close: "閉じる",
  stopTitle: "プロセスを停止します。エージェントには通知されません。",
  force: "強制終了",
  stop: "停止",
  clearTitle:
    "pi-processesは、終了したプロセスをまとめて削除します。会話の履歴は残ります。",
  clear: "終了分を削除",
  forceTitle: "プロセスをすぐに終了させます（SIGKILL）。",
  outputGone:
    "出力はもう取得できません。プロセスが削除されたか、エージェントが再起動された可能性があります。",
  interrupted: "中断したプロセス",
  started: (time) => `${time}に開始`,
  interruptedNote:
    "中断したプロセスのことは、次のメッセージと一緒にエージェントに伝わります。",
  workerRuns: (ids) =>
    `ワーカーの実行：${ids}。待機を停止しても、これらの実行は止まりません。`,
  pauseFollow: "追従を一時停止",
  follow: "末尾に追従",
  paused:
    "追従を一時停止しています。プロセスは続いています。再開すると最新の出力を取得します。",
  outputFailed:
    "出力を読み取れませんでした。表示中の出力は最新ではありません。",
  tailUnknown:
    "残っている出力の末尾を表示しています。それより前の行数は不明です。",
  omitted: (n) => `これより前の${n}行は表示していません。`,
  tail: "残っている出力の末尾です。",
  retentionRestarted: "ログの保存は途中で最初からやり直されています。",
  retentionUnknown: "以前のログが保存されていたかどうかは不明です。",
  output: "プロセスの出力",
  loading: "出力を読み込んでいます…",
  logMatch: "ログの一致",
  logMatchSuppressed: "ログ一致の通知を一部省略",
  woke: " · エージェントが作業を再開",
  steer: " · 作業中のエージェントに通知",
  context: " · エージェントのコンテキストに追加",
  now: "（現在の状態）",
  runsUnknown: "ワーカーの実行：現在の状態を読み取れませんでした。",
  waitTimedOut:
    "待機がタイムアウトしました。ワーカーはまだ作業中かもしれません。",
  waitFailed: "ワーカーの実行が失敗したため、待機が終わりました。",
  checkIn:
    "決めておいた時間が過ぎたため、Taskfleetが途中の状態を返しました。ワーカーはまだ作業中で、エージェントは引き続き待機できます。",
  contextSize:
    "Taskfleetがワーカーのコンテキストサイズを通知しました。ワーカーはまだ作業中で、エージェントは引き続き待機できます。",
  codeUnknown:
    "このコマンドでこのコードが何を意味するか、Habitatにはわかりません。ふつうはエージェントが次のメッセージで説明します。",
  openInventory: "現在のプロセスを開く",
  kept: "この記録は履歴に残ります。以前のプロセスの出力をまだ取得できるかどうかは確認できません。",
  call: "呼び出し",
  showProcess: "プロセスと出力を表示",
  notJoined:
    "この呼び出しに対応する現在のプロセスが見つかりませんでした。メッセージ欄の上にあるプロセスを確認してください。",
  callDetails: "呼び出しの詳細",
  processFallback: "プロセス",
  started_: "開始済み",
});
