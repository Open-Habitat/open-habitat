import { locale } from "../../../i18n";
import { workSentenceText } from "../../workSentence";

export default locale("ja", workSentenceText, {
  unknown: "作業の状態は不明",
  noChanges: "変更はまだなし",
  commits: (n) => `コミット${n}件`,
  changes: (n) => `変更${n}件`,
  merged: "マージ済み",
  closed: "クローズ",
  checkFailed: (n) => (n === 1 ? "チェックが失敗" : `チェック${n}件が失敗`),
  failedShort: "失敗",
  checksRunning: "チェックを実行中",
  runningShort: "実行中",
  checksPassed: "チェックに成功",
  passedShort: "成功",
  noChecks: "チェックなし",
  prName: (n, draft) => `PR #${n}${draft ? " 下書き" : ""}`,
  sentenceUnknown:
    "作業の状態は不明です。ワーカーのブランチについてGitから応答がありませんでした。",
  sentenceNoChanges: "変更はまだありません。",
  onBranch: (n) => `ブランチにコミット${n}件`,
  uncommitted: (n) => `未コミットのファイル${n}個`,
  lines: (added, removed) => `${added}行追加、${removed}行削除。`,
  sourceBranch: "元のブランチ",
  behind: (branch, n) => `${branch}はコミット${n}件分先に進んでいます。`,
  pr: (n, draft, checks) => `PR #${n}${draft ? "（下書き）" : ""}：${checks}。`,
  noPr: "プルリクエストはありません。",
  prUnknown: "プルリクエストの情報を取得できません。",
});
