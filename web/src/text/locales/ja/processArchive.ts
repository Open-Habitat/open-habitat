import { locale } from "../../../i18n";
import { processArchiveText } from "../../processArchive";

export default locale("ja", processArchiveText, {
  dialogTitle: "この会話をアーカイブしますか？",
  handoffTitle: "新しい会話で続けますか？",
  handoffLead:
    "新しい会話が始まる前に、これらのバックグラウンドプロセスを停止します。新しい会話には停止したプロセスの情報が伝えられ、必要に応じて再起動できます：",
  handoffConfirm: "続けて停止",
  dialogLead:
    "この会話には実行中のバックグラウンドプロセスがあります。アーカイブする前に次を停止します：",
  commandNote: "プロセスの進行中の作業とログは失われることがあります。",
  cancel: "キャンセル",
  confirm: "アーカイブして停止",
  stopped: (names) =>
    `停止しました：${names}。復元しても、停止したプロセスは再起動しません。`,
  stopFailedBoth: (stopped, remaining) =>
    `停止しました：${stopped}。停止できませんでした：${remaining}。会話はアーカイブされていません。`,
  stopFailedRemaining: (remaining) =>
    `停止できませんでした：${remaining}。会話はアーカイブされていません。`,
  stopFailedStopped: (stopped) =>
    `停止しました：${stopped}。会話はアーカイブされていません。`,
  piStopFailed: (stopped) =>
    stopped
      ? `停止しました：${stopped}。エージェントの停止を確認できませんでした。会話はアーカイブされていません。`
      : "エージェントの停止を確認できませんでした。会話はアーカイブされていません。",
  commitFailed: (stopped) =>
    stopped
      ? `アーカイブを保存できませんでした。停止しました：${stopped}。会話はアーカイブされていません。`
      : "アーカイブを保存できませんでした。会話はアーカイブされていません。",
  stateUnknown:
    "バックグラウンドプロセスの状態を読み取れませんでした。会話はアーカイブされていません。",
  inProgress: "この会話はすでにアーカイブ中です。",
  dialogLeadWorkers:
    "この会話には未完了のワーカーがあります。アーカイブ前に停止し、その作業はブランチとワークツリーに残ります：",
  dialogLeadBoth:
    "この会話には実行中のバックグラウンドプロセスと未完了のワーカーがあります。アーカイブ前にすべて停止します：",
  workerNote:
    "ワーカーの作業はブランチとワークツリーに残ります。復元しても再起動しません。",
  stoppedWorkers: (names: string) =>
    `ワーカーを停止しました：${names}。その作業はブランチとワークツリーに残ります。復元しても再起動しません。`,
  stoppedBoth: (processes: string, workers: string) =>
    `プロセスを停止しました：${processes}。ワーカーを停止しました：${workers}。ワーカーの作業はブランチとワークツリーに残ります。復元しても停止したプロセスやワーカーを再起動しません。`,
  workersSkipped: "ワーカーは停止しませんでした。",
  workersUnknown:
    "ワーカーの状態を読み取れませんでした。会話はアーカイブされていません。",
  workersUnknownLead:
    "このままアーカイブできますが、ワーカーは停止されません。",
  archiveAnyway: "このままアーカイブ",
  workerChildren: (names: string) =>
    `ワーカーが開始した別の実行が残ります：${names}。会話はアーカイブされていません。`,
  workerStopFailed: (stopped: string, remaining: string) =>
    stopped && remaining
      ? `停止しました：${stopped}。ワーカーを停止できませんでした：${remaining}。会話はアーカイブされていません。`
      : remaining
        ? `ワーカーを停止できませんでした：${remaining}。会話はアーカイブされていません。`
        : `停止しました：${stopped}。会話はアーカイブされていません。`,
});
