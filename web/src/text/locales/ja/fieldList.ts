import { locale } from "../../../i18n";
import { fieldListText } from "../../fieldList";

export default locale("ja", fieldListText, {
  changedCount: (n) => `変更${n}個`,
  matchCount: (n) => `${n}件一致`,
  searchFile: "ファイルを検索",
  typeAfterAt: "メッセージの@に続けて入力",
  searchFilePlaceholder: "ワークスペース全体を検索",
  searchCommand: "コマンドまたはスキルを検索",
  preview: "プレビュー",
  marked: (n) => `${n}個を選択中`,
  clear: "クリア",
  add: (n) => (n === 1 ? "パスを追加" : `${n}個のパスを追加`),
  folderLoading: "読み込んでいます…",
  folderMore:
    "フォルダにはほかにもファイルがあります。名前で検索してください。",
  noFiles: "ファイルはありません。",
  groups: {
    skill: "スキル",
    prompt: "テンプレート",
    extension: "拡張機能",
  },
  keySelect: "移動",
  keyMark: "選択",
  keyInsert: "挿入",
  keyRun: "実行",
  keyShowInFolder: "フォルダ内で表示",
  keyFolder: "フォルダを開閉",
  keyBackToText: "テキストに戻る",
  keyAddToStart: "メッセージの先頭に追加",
  keyAddTop: "一番上を挿入",
  keySelects: "選択",
  keySendsAsIs: "テキストをそのまま送信",
  keyClose: "閉じる",
  keySearchAndSeveral: "検索と複数選択",
  keyToFiles: "ファイル",
  keyToCommands: "コマンド",
});
