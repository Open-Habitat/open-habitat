import { formatNumber, locale } from "../../../i18n";
import { editorFilePreviewText } from "../../editorFilePreview";

export default locale("ja", editorFilePreviewText, {
  tableCaption: (rows, columns, separator, limit) =>
    `${formatNumber(rows, undefined, "ja")}行 · ${columns}列 · 区切り：${{ semicolon: "セミコロン", tab: "タブ", comma: "カンマ" }[separator]}${limit ? ` · 最初の${formatNumber(limit, undefined, "ja")}行を表示` : ""}`,
  inert:
    "プレビューでは、スクリプトの実行もネットワークからの読み込みもしません。リンクと、相対パスで指定した画像は機能しません。",
});
