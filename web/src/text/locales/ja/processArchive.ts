import { locale } from "../../../i18n";
import { processArchiveText } from "../../processArchive";

export default locale("ja", processArchiveText, {
  dialogTitle: "この会話をアーカイブしますか？",
  handoffTitle: "新しい会話で続けますか？",
  handoffLead:
    "新しい会話が始まる前に、これらのバックグラウンドプロセスを停止します。Taskfleetの実行は自動的に新しい会話へ移ります。新しい会話には停止したプロセスの情報が伝えられ、必要に応じて再起動できます：",
  handoffConfirm: "続けて停止",
  dialogLead:
    "この会話には実行中のバックグラウンドプロセスがあります。アーカイブする前に次を停止します：",
  sharingLead:
    "アーカイブする前に共有が終了します。次の人はアクセスまたは招待を失います：",
  participantJoined: "参加中",
  participantInvited: "招待済み、未参加",
  sharingNote: "復元しても参加者や招待は戻りません。",
  commandNote: "プロセスの進行中の作業とログは失われることがあります。",
  processRestoreNote: "復元しても、停止したプロセスは再起動しません。",
  showCommand: "コマンドを表示",
  processLost: "停止すると、進行中の作業とログは失われます。",
  processWaitOther:
    "これはこの会話以外のTaskfleet実行を待っているだけです。停止すると待機は終わりますが、実行は他の会話に残り、移動しません。",
  processWaitUnknown:
    "これが待機だけなのか確認できません。他の作業もしている場合、進行中の作業とログは失われます。待機だけなら何も失われません。",
  cancel: "キャンセル",
  confirm: "アーカイブして停止",
  confirmSharing: "アーカイブして共有を終了",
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
    "この会話には未完了のワーカーがあります。アーカイブ前に停止します：",
  dialogLeadBoth:
    "この会話には実行中のバックグラウンドプロセスと未完了のワーカーがあります。アーカイブ前にすべて停止します：",
  dialogLeadHelpers:
    "この会話にはラウンドの途中にいるヘルパーがいます。アーカイブ前にそのラウンドを停止します：",
  dialogLeadProcessesAndHelpers:
    "この会話には実行中のバックグラウンドプロセスとラウンドの途中にいるヘルパーがいます。アーカイブ前にプロセスを停止し、ヘルパーのラウンドを中断します：",
  dialogLeadWorkersAndHelpers:
    "この会話には未完了のワーカーとラウンドの途中にいるヘルパーがいます。アーカイブ前にワーカーを停止し、ヘルパーのラウンドを中断します：",
  dialogLeadAll:
    "この会話には実行中のバックグラウンドプロセス、未完了のワーカー、ラウンドの途中にいるヘルパーがいます。アーカイブ前にプロセスとワーカーを停止し、ヘルパーのラウンドを中断します：",
  workerNote:
    "ワーカーの作業はブランチとワークツリーに残ります。復元しても再起動しません。",
  helperNote:
    "ヘルパー、そのセッション、未コミットの変更は残ります。作業はブランチとワークツリーに残ります。復元しても新しいラウンドは始まりません。",
  workerHelperNote:
    "ワーカーとヘルパーの作業はブランチとワークツリーに残ります。ヘルパー、そのセッション、未コミットの変更は残ります。復元してもワーカーは再起動せず、新しいヘルパーのラウンドも始まりません。",
  stoppedWorkers: (names: string) =>
    `ワーカーを停止しました：${names}。その作業はブランチとワークツリーに残ります。復元しても再起動しません。`,
  stoppedHelpers: (names: string) =>
    `ヘルパーのラウンドを停止しました：${names}。ヘルパー、そのセッション、未コミットの変更は残りました。作業はブランチとワークツリーに残ります。復元しても新しいラウンドは始まりません。`,
  stoppedBoth: (processes: string, workers: string) =>
    `プロセスを停止しました：${processes}。ワーカーを停止しました：${workers}。ワーカーの作業はブランチとワークツリーに残ります。復元しても停止したプロセスやワーカーを再起動しません。`,
  sharingEnded: (names: string) =>
    `共有を終了しました：${names}。復元しても参加者や招待は戻りません。`,
  workersSkipped: "ワーカーは停止しませんでした。",
  workersUnknown:
    "ワーカーの状態を読み取れませんでした。会話はアーカイブされていません。",
  workersUnknownLead:
    "このままアーカイブできますが、ワーカーは停止されません。",
  archiveAnyway: "このままアーカイブ",
  workerStarted: (n: number) =>
    `他にワーカーを${n}件開始しました。これらも停止します`,
  workerStopFailed: (stopped: string, remaining: string) =>
    stopped && remaining
      ? `停止しました：${stopped}。停止できませんでした：${remaining}。会話はアーカイブされていません。`
      : remaining
        ? `停止できませんでした：${remaining}。会話はアーカイブされていません。`
        : `停止しました：${stopped}。会話はアーカイブされていません。`,
});
