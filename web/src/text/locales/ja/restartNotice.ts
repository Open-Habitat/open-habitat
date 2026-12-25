import { locale } from "../../../i18n";
import { restartNoticeText } from "../../restartNotice";

// Times come in as syncedTime's text, for example "14:05".
export default locale("ja", restartNoticeText, {
  runState: {
    merged: "完了、マージ済み",
    not_merged: "完了、未マージ",
    failed: "失敗",
    cancelled: "キャンセル",
    awaiting: "返答待ち",
    stalled: "停滞（Taskfleetの判定）",
    handed_over: "後続のワーカーを待っています",
  },
  roundReported: (n) => `ラウンド${n}を報告し、親エージェントを待っています`,
  turnCut: "エージェントの途中の作業は中断されました。",
  queueUnsaved:
    "この停止の前のバージョンのHabitatは、順番を待っていたメッセージを保存していませんでした。その時に送ったメッセージが会話にない場合は、もう一度送信してください。",
  cutOff: (n) => `同時に、バックグラウンド処理${n}件が中断されました。`,
  nothingCut: "中断された作業はありません。",
  stop: {
    idle: (at, cut) =>
      `10分間動きがなかったため、Piは${at}に停止しました。${cut}`,
    room: (at, cut) =>
      `別の会話のための空きを作るため、Piは${at}に停止しました。${cut}`,
    person: (at, cut) => `自分でエージェントを${at}に停止しました。${cut}`,
    crash: (at, cut) => `Piが${at}にクラッシュしました。${cut}`,
    restart: (at, cut) =>
      `アップデートなどのためHabitatが${at}に再起動し、Piは遅くともその時点で停止しました。${cut}`,
  },
  wokeBecause: {
    settled: "待っていた実行が終わったためです。",
    cut_off:
      "待っていたバックグラウンド処理が中断され、終了の知らせが届かなくなったためです。",
    turn_cut: "再起動で中断された作業を終わらせるためです。",
  },
  wake: {
    asleep:
      "メッセージを書くとエージェントが起動します。メッセージと一緒に、これと同じ説明がエージェントに届きます。",
    waking: "エージェントを起動しています…",
    awake: "エージェントは起動しています。送信すると返信します。",
    asleepWaits:
      "待っていた作業が終わるとエージェントが起動します。メッセージを書いて起動することもできます。",
    refused:
      "現在、エージェントを起動できません。メッセージを送信すると起動します。",
  },
  refusedBecause: (why) => `エージェントを起動できませんでした。${why}`,
  markerLabel: "エージェントの休止",
  cardLabel: "エージェントは休止中",
  rested: (range) => `エージェントの休止：${range}`,
  resting: "エージェントは休止中",
  cutList: "中断されたバックグラウンド処理：",
  endedMeanwhile: "その間に終了",
  branchKept: "ブランチは保持",
  stillRunning: "まだ実行中",
  runningSince: (at) => `${at}から実行中`,
  running: "実行中",
  waitCut: "待機が中断",
  nobodyWaits: "結果を待つエージェントなし",
  unavailable: "現在、一部のバックグラウンド処理の情報を読み込めません。",
  woke: (byHabitat, at, because) =>
    `${at ? `${at.trim()}に、` : ""}${byHabitat ? "Habitatがエージェントを起動しました。" : "メッセージを受けてエージェントが起動しました。"}${because}エージェントにはこの説明が届いています。`,
  restarted: "エージェントを再起動しました",
  stillRunningCut: (names) => `まだ実行中、待機が中断：${names}`,
});
