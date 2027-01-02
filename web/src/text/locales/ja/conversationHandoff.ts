import { formatNumber, locale } from "../../../i18n";
import { conversationHandoffText } from "../../conversationHandoff";

export default locale("ja", conversationHandoffText, {
  label: "次のステップの提案",
  worker: "ワーカー",
  workerQuestion: (worker: string) => `${worker}が回答を待っています`,
  workerQuestions: (worker: string, others: number) =>
    `${worker}を含む${formatNumber(others + 1)}件が回答を待っています`,
  workerFinished: (worker: string) => `${worker}が作業を完了しました`,
  workerStopped: (worker: string) => `${worker}が停止しました`,
  questionShort: (worker: string) => `回答待ち：${worker}`,
  questionsShort: (worker: string, total: string) =>
    `回答待ち${total}件：${worker}`,
  finishedShort: (worker: string) => `完了：${worker}`,
  stoppedShort: (worker: string) => `停止：${worker}`,
  workerContinue: "新しい会話を始めると、作業を続けられます。",
  workerDeadline: (time: string) => `回答期限まであと${time}`,
  continuesOn: (name: string) => `${name}で続行`,
  inspect: "最初のメッセージを表示",
  start: "新しい会話で続ける",
  stay: "ここで続ける",
  starting: "続きの会話を開いています…",
  arrived: (title: string) => `新しい会話で続けます：${title}`,
  previous: "前の会話",
  openingAuthor: "前の会話のエージェントによる最初のメッセージ",
  next: "続きの会話を開く",
  continued: (title: string) => `作業の続き：${title}`,
  stopped: (names: string) => `停止しました：${names}。`,
  opening:
    "前の会話をアーカイブする前に、最初のメッセージが保存されたか確認しています。",
  sourceKept:
    "前の会話は開いたままです。そこで続けることも、新しい会話が始まったか確認することもできます。最初のメッセージは再送信されません。",
  sourceKeptHere:
    "この会話は開いたままです。最初のメッセージは再送信されません。",
  handoff_start_failed:
    "続きの会話を開始できませんでした。下書きはそのままです。もう一度試せます。",
  handoff_capacity:
    "現在、新しい会話のための空きがありません。別の会話を停止するか、ここで続けてください。",
  handoff_history_unavailable:
    "この会話の履歴を確認できませんでした。続きの会話は開始していません。",
  handoff_busy:
    "この会話はまだ作業中です。ターンが終わってから、もう一度お試しください。",
  handoff_process_active:
    "バックグラウンドプロセスが終わってから、もう一度お試しください。プロセスは停止していません。",
  handoff_workers_full:
    "ワーカーの引き継ぎが多すぎるため、ワーカーを移せませんでした。ここで続けてください。",
  handoff_wake_pending:
    "この会話には、配信がすでに始まっている再開予定があります。完了を待つかキャンセルしてから、切り替えてください。",
  handoff_work_unknown:
    "進行中の作業を確認できませんでした。ここで続けるか、あとでもう一度お試しください。",
  handoff_model_unavailable:
    "続きの会話のモデルまたは思考レベルを利用できません。この会話で続けられます。",
  handoff_model_catalog_unavailable:
    "利用できるモデルを確認できませんでした。続きの会話は開始していません。あとでもう一度お試しください。",
  ruled: (why: string) => `${why}続きの会話は開始していません。`,
  handoff_stale: "この提案はすでに古くなっています。ここで続けてください。",
  handoff_unavailable: "この会話では引き継ぎを利用できません。",
  handoff_in_progress:
    "別のタブがすでに続きの会話を開いています。そのまま待ってください。最初のメッセージは再送信しないでください。",
  unknown:
    "切り替えできたか確認できませんでした。続ける前に、会話の状態を確認してください。",
});
