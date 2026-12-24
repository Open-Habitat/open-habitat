import { locale } from "../../../i18n";
import { previewPaneText } from "../../previewPane";

export default locale("ja", previewPaneText, {
  nothingSelected: "何も選択していません。",
  source: "提供元",
  runsAtOnce: "選ぶとすぐに実行します。エージェントには何も送信しません。",
  terminalOnly:
    "この拡張機能のコマンドはエージェントのターミナルでメニューを開くため、ブラウザからは実行できません。",
  addsSkill:
    "メッセージの先頭に追加します。送信すると、エージェントがスキルを読み込みます。",
  addsPrompt:
    "メッセージの先頭に追加します。送信すると、エージェントがテンプレートを展開します。",
  addsCommand:
    "メッセージの先頭に追加します。送信すると、エージェントがコマンドを実行します。",
  previewFailed: "プレビューを読み込めませんでした。",
  reading: "読み込んでいます…",
  binary: "バイナリファイルのため、プレビューはありません。",
  changedState: "変更あり：最後のコミット以降の変更です。",
  untrackedState: "新しいファイルで、まだGitに入っていません。",
  changedBeneath: (n) => `変更されたファイル${n}個`,
  emptyFolder: "フォルダは空です。",
});
