import { locale } from "../../../i18n";
import { worktreeCleanupText } from "../../worktreeCleanup";

export default locale("ja", worktreeCleanupText, {
  keptPartial: "一部が削除されずに残りました。",
  keptChanged: "変更されていたため、残しました。",
  branchKept: (branch, moved) =>
    `ブランチ${branch}は、${moved ? "変更されていた" : "使用中の"}ため残しました。`,
  removed: (n) => `ワークツリー${n}個を整理しました。`,
  title: "ワークツリー",
  cleanAll: (n) => `マージ済みをすべて整理${n ? `（${n}）` : ""}…`,
  intro: (all) =>
    `${all ? "すべてのワークスペースにある、" : ""}Gitのリンクされたワークツリーを、Gitが現在認識しているとおりに表示しています。マージなどのGitの作業は、エージェントが会話の中で行います。ここではワークツリーを削除できます。Taskfleetの実行が続いているワークツリーは削除しません。`,
  readFailed: "ワークツリーを読み取れませんでした。",
  retry: "再試行",
  reading: "ワークツリーを読み取っています…",
  first: (n) => `最初の${n}個を表示しています。`,
  incomplete:
    "一部のワークスペースのワークツリーを読み取れなかったため、この一覧には不足があるかもしれません。",
});
