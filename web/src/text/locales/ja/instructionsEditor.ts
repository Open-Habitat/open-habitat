import { locale } from "../../../i18n";
import { instructionsEditorText } from "../../instructionsEditor";

export default locale("ja", instructionsEditorText, {
  preview: "プレビュー",
  edit: "編集",
  tabs: "表示",
  save: "保存",
  saving: "保存しています",
  cancel: "キャンセル",
  unsaved: "未保存の変更があります",
  saved: "保存しました",
  rawLabel: "Markdown形式の指示",
  rawHint: "プレーンテキストです。#で見出し、-で箇条書きになります。",
  kept: "変更なし",
  added: "新規",
  mergedTitle: "編集中に指示が変更されました。",
  mergedLead: (n) =>
    `ほかの場所での変更${n}件を、編集中のテキストに取り込みました。まだ何も保存していません。内容を確認して、もう一度保存してください。`,
  conflictLead:
    "同じ箇所がほかの場所でも変更されました。先に、どちらを残すか選んでください。",
  conflictBlocks: "先に、どちらを残すか選んでください。",
});
