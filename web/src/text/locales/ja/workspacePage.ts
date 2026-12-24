import { locale } from "../../../i18n";
import { workspacePageText } from "../../workspacePage";

export default locale("ja", workspacePageText, {
  iconAuto: "自動",
  iconLogo: "リポジトリのロゴ",
  iconImage: "画像",
  unchanged:
    ".open-habitat.yamlはすでにこの内容だったため、何も変更していません。",
  written: ".open-habitat.yamlに書き込みました。",
  committed:
    ".open-habitat.yamlに書き込み、コミットしました。プッシュはしていません。",
  iconRestored: "アイコンを元に戻しました：",
  icon: "アイコン：",
  suggestionsBack: (detail) =>
    `${detail}提案は、アイコンからもう一度表示できます。`,
  undo: "元に戻す",
  suggestions: "提案",
  gitLabel: (branch, changes) => `${branch} · 変更${changes}件`,
  gitUnknown: "Gitの状態は不明",
  waiting: (n) => `${n}件が返答待ち`,
  working: (n) => `${n}件が作業中`,
  background: (n) => `${n}件がバックグラウンド処理を待機中`,
  gitUnreadable:
    "Gitの状態を読み取れませんでした。表示中の状態は確認できていません。",
  directory: "ディレクトリ · Gitのワークスペースではありません",
  iconUnavailable:
    "ワークスペースの状態を確認できると、アイコンを変更できるようになります。",
  askModel: "モデルに提案してもらう…",
  iconSource: "アイコン：",
  hidden: "非表示 · ファイルと会話は残ります ·",
  hiddenNotice: "非表示にしました",
  hiddenRail:
    "ファイルと会話は残ります。サイドバーの一番下の「非表示」グループにあります。",
  repoLogo: "リポジトリのロゴ",
  close: "閉じる",
  recheckCreation: "作成できたか確認",
  refreshDefault: "既定のエージェントの情報を更新",
  chooseModel: "別のモデルを選択",
  modelTitle: "新しい会話のモデル",
  startWithModel: "選んだモデルで会話を始める",
  rename: "表示名を変更…",
  renameTitle: "表示名を変更",
  displayName: "表示名",
  save: "保存",
  openConversations: "開いている会話",
  open: "開いている会話",
  empty: "開いている会話はありません。+から新しい会話を始められます。",
  done: (n) => `完了 · ${n}`,
  seenAll: "名前、READMEの冒頭、スタートページ、言語、ロゴのパス",
  seenName: "名前",
  seenReadme: "READMEの冒頭",
  seenStart: "スタートページ",
  seenLanguages: (languages) => `言語（${languages}）`,
  seenLogo: "ロゴのパス",
  languagePercent: (name, percent) => `${name} ${percent}%`,
});
