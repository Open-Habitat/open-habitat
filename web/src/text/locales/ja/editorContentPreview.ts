import { locale } from "../../../i18n";
import { editorContentPreviewText } from "../../editorContentPreview";

export default locale("ja", editorContentPreviewText, {
  startPage: "スタートページ",
  plain: "通常の文書として表示",
  special: "スタートページとして表示",
  checking: "スタートページを確認しています…",
  unavailable:
    "スタートページを確認できませんでした。通常のプレビューを表示しています。",
  declined:
    "このスタートページは、ページとして表示できません。次の項目を修正してください：",
  valid: "スタートページとして有効な内容です",
  guides: "目標ごとの案内",
  goalHint: "目標を選ぶと、下に案内が表示されます。",
  when: "使う場面",
  what: "行うこと",
  steps: "手順",
  prompt: "最初の依頼",
  skill: "スキル",
  name: "会話の名前",
  immediate: "依頼はすぐに送信されます",
  problems: {
    too_large: "スタートページがサイズの上限（32 KiB）を超えています。",
    invalid_utf8: "内容の文字コードに誤りがあります。",
    missing_frontmatter: "先頭の---とページ情報がありません。",
    missing_frontmatter_end: "ページ情報の終わりを示す---がありません。",
    invalid_frontmatter:
      "ページ情報に不明な項目があるか、構造または値が正しくありません。",
    invalid_page_fields:
      "ページの項目が不足しているか、長さまたは数の上限を超えています。",
    invalid_goal_fields:
      "目標の項目が不足しているか、値、長さ、数のいずれかが許可されていません。",
    invalid_step: "手順が空か、1024バイトを超えています。",
    invalid_skill: "このスキル名は使えません。",
  },
});
