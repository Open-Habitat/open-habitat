import { locale } from "../../../i18n";
import { processesText } from "../../processes";

export default locale("ja", processesText, {
  run: {
    working: "作業中",
    idle: "返答待ち",
    waiting_parent: "親エージェントを待っています",
    handedOver: "後続のワーカーに引き継ぎ済み",
    waitingSuccessor: "後続のワーカーを待っています",
    merged: "マージ済み",
    unmerged: "未マージ",
    unmergedKept: "未マージ · 作業は残っています",
    failed: "失敗",
    failedKept: "失敗 · 作業は残っています",
    unknown: "状態不明",
    cancelledKept: "キャンセル済み · 作業は残っています",
  },
  interruptedRestart: "サーバーの再起動で中断",
  interruptedStopped: "エージェントの停止で中断",
  exit: {
    killed: "停止済み",
    notStarted: "起動失敗",
    lost: "消失",
    done: "完了",
    crashed: "クラッシュ",
    failed: "失敗",
    waitTimeout: "待機がタイムアウト",
    runFailed: "ワーカーの実行が失敗",
    checkIn: "途中確認",
    contextSize: "コンテキストサイズ通知",
    ended: "終了",
  },
  status: {
    running: "実行中",
    terminating: "停止しています…",
    terminate_timeout: "停止できませんでした",
    killed: "停止済み",
  },
});
