import { locale } from "../../../i18n";
import { turnChangesText } from "../../turnChanges";

export default locale("ja", turnChangesText, {
  changes: "変更",
  files: (n) => `ファイル${n}個`,
  showChanges: "このターンの変更を表示",
  timeline: "タイムライン",
  timelineLabel: "変更をターンのタイムラインで表示",
  written: "書き込み",
  deleted: "削除",
  byCommand: "コマンドで変更",
  edits: (n) => `編集${n}回`,
  showDiff: (path) => `${path}の変更を表示`,
  commandNote: "変更したコマンド：",
  commandSource:
    "コマンドがファイルの内容をどう変えたかは、ツール呼び出しからはわかりません。",
  deletedNote: "コマンドがファイルを削除しました。",
  deletedLines: (n) => `コマンドがファイルを削除しました。${n}行ありました。`,
  writtenNote:
    "エージェントがファイル全体を書き込みました。このターンでは先にファイルを読んでいないため、以前の内容は表示できません。",
  editsNote:
    "このターンでは編集前にファイル全体を読んでいないため、編集をそのまま表示しています。",
  openEditor: "エディターで開く",
  openEditorAt: (line) => `エディターで開く · ${line}行目`,
  final: "最終結果",
  stage: (n) => `段階${n}`,
  eventLabel: (i, n, time, tool) => `変更${i}/${n} · ${time} · ${tool}`,
  marker: (path, i, time) => `${path}：変更${i}、${time}`,
  finalOf: (path) => `${path}：最終結果`,
  steps: "変更と最終結果",
  unread: "このターンの変更を読み取れませんでした。",
  retry: "再試行",
  added: "新規",
  renamed: "移動",
  renamedFrom: (path) => `${path}から移動しました。`,
  byCommandNote: "コマンドまたはスクリプトによる変更です。",
  binary: "バイナリファイルのため、行ごとの変更は表示しません。",
  noLines: "内容は変わっていません。変わったのはファイル名か権限だけです。",
  diffUnread: "変更を読み取れませんでした。",
  diffCut: "変更が長いため、先頭部分だけを表示しています。",
  unrecorded: (n) =>
    n === 1
      ? "このファイルは、ターンのスナップショットに記録されていません："
      : "これらのファイルは、ターンのスナップショットに記録されていません：",
  more: (n) => `ほか${n}個`,
  filesMore: (n) =>
    `ほかに${n}個のファイルが変更されましたが、ここには表示していません。`,
});
