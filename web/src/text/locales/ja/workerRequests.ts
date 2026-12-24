import { locale } from "../../../i18n";
import { workerRequestsText } from "../../workerRequests";

const actions =
  "作業の状態を確認してください。残すべき作業は回収し、内容がすでにマージまたは公開されているコピーは破棄してください。完成していて未整理の変更がないブランチは、作業が元のブランチに入るべきものであればマージしてください。終わっていない作業は続けてください。私に質問するのは、ほかのどこにもない未マージの作業があり、その扱いに私が気にかけるような判断が必要な場合だけにしてください。";

export default locale("ja", workerRequestsText, {
  // workerRequests.ts finds a sent request by the Finnish or English marker, so
  // the English one stays inside this one.
  marker: (runId) => `実行ID：Taskfleet run ${runId}`,
  at: (time) => `（${time}）`,
  merged: "マージ済み、ワークツリーは残っています",
  failed: (when) => `失敗${when}、作業は残っています`,
  ended: (when) => `終了${when}、未マージ、作業は残っています`,
  branch: (branch) => `ブランチ ${branch}`,
  worktree: (path) => `ワークツリー ${path}`,
  line: (title, facts, what) => `「${title}」（${facts}）：${what}`,
  startedBy: (parent) => `このワーカーは会話「${parent}」が起動しました。`,
  one: (line, from) =>
    `次のワーカーを処理してください。${line}。${from}\n\n${actions}`,
  manyStartedBy: (parent) =>
    `これらのワーカーは会話「${parent}」が起動しました。\n`,
  many: (n, list, from) =>
    `終了した次の${n}件のワーカーを処理してください：\n${list}\n${from}\nワーカーごとに個別に処理してください。${actions}`,
});
