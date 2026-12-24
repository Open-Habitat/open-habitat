import { locale } from "../../../i18n";
import { worktreeAttentionText } from "../../worktreeAttention";

export default locale("ja", worktreeAttentionText, {
  count: (n, size) => `${n} · ${size}`,
  intro:
    "このワークスペースにある、エージェントの作業コピーです。自分の対応が必要なものを表示しています。",
  nothing: "対応が必要なものはありません。",
  kind: {
    helper: "ヘルパー",
    worker: "ワーカー",
    ended: "ワーカー、終了済み",
    none: "ワークツリー",
  },
  from: (conversation, tag) => (
    <>
      元の会話：{conversation} {tag}
    </>
  ),
  archived: "アーカイブ済み",
  active: "進行中",
  helperWaiting: "ヘルパーが、次の回の作業のために作業コピーを残しています。",
  helperLanded: "これまでの回の作業は、すべてマージ済みです。",
  helperWorking: "ヘルパーがここで今回の作業をしています。",
  helperAttention:
    "ヘルパーの作業が止まったか、マージされずに残っているため、作業コピーは自動では解放されません。エージェントが会話の中で対応します。",
  workerWorking:
    "ワーカーがここでタスクを進めています。完了すると、親エージェントが作業をマージします。",
  workerWaiting:
    "ワーカーは作業を終え、エージェントがマージまたは破棄するのを待っています。",
  workerAttention:
    "ワーカーの作業が止まっています。どうするかは、エージェントが会話の中で決めます。",
  archivedNobody:
    "会話がアーカイブされているため、復元するまで誰も対応しません。",
  ended: "ワーカーは終了し、この作業コピーはもう誰も使っていません。",
  none: "このワークツリーを使っているエージェントはありません。",
  merged: "作業はマージ済みのため、削除しても失われるものはありません。",
  ahead: (n) => `作業コピーを削除しても、コミット${n}件はブランチに残ります。`,
  dirty: "保存されていない変更があります。",
  missing: "ディレクトリは削除されていますが、Gitにはまだ記録が残っています。",
  releases: (when) => `${when}に自動で解放されます。`,
  releasesSoon: "まもなく自動で解放されます。",
  today: (time) => `今日${time}`,
  tomorrow: (time) => `明日${time}`,
  on: (date) => date,
  restore: "会話を復元",
  open: "会話を開く",
  gitFacts: "Gitの詳細",
  directory: "ディレクトリ",
  branch: "ブランチ",
  size: "サイズ",
  run: "Taskfleetの実行",
  aheadOf: (n, base) => `ブランチ${base}にないコミット${n}件`,
  mergedInto: "マージ済み",
  rest: (n) => `ほか${n}個は対応不要`,
  restRelease: (names) => `${names}は自動で解放`,
  restWaiting: (names) => `${names}はエージェント待ち`,
  restWorking: (names) => `${names}は作業中`,
});
