import { locale } from "../../../i18n";
import { browserEditorText } from "../../browserEditor";

export default locale("ja", browserEditorText, {
  saving: "保存しています…",
  pending: (agent, n) =>
    `${agent ? "エージェント" : "ディスク"}の変更${n}件が取り込み待ち`,
  conflicts: (n) => `変更あり · 競合${n}件`,
  imported: (agent, n) =>
    `変更あり · ${agent ? "エージェント" : "ディスク"}の変更${n}件を取り込み済み`,
  undone: (agent) =>
    `変更あり · ${agent ? "エージェント" : "ディスク"}の変更は含まない`,
  modified: "変更あり",
  importNowHint: "今すぐ取り込みます。押さなくても、入力が止まると取り込みます",
  importNow: "今すぐ取り込む",
  undoImport: "取り込みを元に戻す",
  reimport: "もう一度取り込む",
  chooseFile: "ファイルを選択",
  view: "表示",
  text: "テキスト",
  backToText: "テキストに戻る · Esc",
  views: {
    markdown: "プレビュー",
    yaml: "プレビュー",
    table: "表",
    image: "画像",
    page: "ページ",
  },
  saveReplaceAgent: "保存してエージェントの版を置き換える",
  saveReplaceDisk: "保存してディスクの版を置き換える",
  save: "保存",
  saveWith: (keys) => `保存 · ${keys}`,
  saveWaits: (n, agent) =>
    `まだ保存できません。競合している${n}か所で、「自分」「${agent ? "エージェント" : "ディスク"}」「両方」のどれかを選んでください。`,
  loadingEditor: "テキストエディターを読み込んでいます…",
  loadingPreview: "プレビューを読み込んでいます…",
  openHint:
    "ファイルの一覧または会話のリンクから、テキストファイルを開いてください。",
  discardReload: "変更を破棄して再読み込み",
});
