import { locale } from "../../../i18n";
import { spinoffStateText } from "../../spinoffState";

export default locale("ja", spinoffStateText, {
  working: "作業中",
  awaitingInput: "ターミナルで入力待ち · 親エージェントを待っています",
  idle: "停止 · 親エージェントを待っています",
  waiting_parent: "親エージェントを待っています",
  handedOver: "後続のワーカーに引き継ぎ済み",
  waitingSuccessor: "後続のワーカーを待っています",
  merged: "マージ済み",
  unmerged: "未マージ",
  unmergedKept: "未マージ · 作業は残っています",
  failed: "失敗",
  failedKept: "失敗 · 作業は残っています",
  unknown: "状態不明",
  roundWorking: (n) => `ヘルパー · ラウンド${n}の作業中`,
  roundRefused: (n) => `ヘルパー · ラウンド${n}は開始されませんでした`,
  roundWaiting: (n) => `ヘルパー · ${n}ラウンド · 親エージェントを待っています`,
  roundDormant: (n) => `ヘルパー · ${n}ラウンド · 休眠中`,
  workerOrdinal: (n) => `${n}人目のワーカー`,
});
